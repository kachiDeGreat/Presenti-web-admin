import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { exec } from 'child_process';
import { promisify } from 'util';
import nodemailer from 'nodemailer';

const execAsync = promisify(exec);

function splitTerse(line: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\' && i + 1 < line.length) {
      current += line[i + 1];
      i++;
    } else if (line[i] === ':') {
      parts.push(current);
      current = '';
    } else {
      current += line[i];
    }
  }
  parts.push(current);
  return parts;
}

function wifiScanPlugin(): Plugin {
  return {
    name: 'wifi-scan-api',
    configureServer(server) {
      server.middlewares.use('/api/scan-wifi', async (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        try {
          // Trigger hardware rescan
          try {
            await execAsync('nmcli dev wifi rescan', { timeout: 2000 });
          } catch {
            // ignore rescan timeout
          }

          const { stdout } = await execAsync(
            'nmcli -t -f IN-USE,SSID,BSSID,SIGNAL,BARS,SECURITY,FREQ,CHAN dev wifi list',
            { timeout: 4000 }
          );

          const lines = stdout.trim().split('\n').filter(Boolean);
          const seen = new Set<string>();
          const networks = [];

          for (const line of lines) {
            const [inUse, ssid, bssid, signal, bars, security, freq, chan] = splitTerse(line);
            if (!ssid || ssid === '--') continue;
            const cleanBssid = bssid ? bssid.toLowerCase() : '';
            const key = `${ssid}-${cleanBssid}`;
            if (seen.has(key)) continue;
            seen.add(key);

            networks.push({
              inUse: inUse === '*',
              ssid,
              bssid: cleanBssid,
              signal: `${signal}%`,
              bars: bars || '',
              security: security || 'Open',
              band: freq && freq.includes('5') ? '5 GHz' : '2.4 GHz',
              freq: freq || '',
              channel: parseInt(chan || '1', 10),
            });
          }

          // Sort connected network first, then by signal
          networks.sort((a, b) => {
            if (a.inUse && !b.inUse) return -1;
            if (!a.inUse && b.inUse) return 1;
            return parseInt(b.signal, 10) - parseInt(a.signal, 10);
          });

          res.end(JSON.stringify({ success: true, networks }));
        } catch (error: unknown) {
          const errMsg = error instanceof Error ? error.message : 'Scan error';
          res.end(JSON.stringify({ success: false, networks: [], error: errMsg }));
        }
      });
    },
  };
}

function authEmailPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'auth-email-api',
    configureServer(server) {
      server.middlewares.use('/api/auth/send-otp', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end(JSON.stringify({ error: 'Method not allowed' }));
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const { email, code, purpose, subject, html } = JSON.parse(body || '{}');

            // 1. Primary: Try Gmail SMTP if app password configured (Delivers to any email worldwide without custom domain)
            const gmailPass = (
              env.GMAIL_APP_PASSWORD ||
              env.APPN_PASSWORD ||
              process.env.GMAIL_APP_PASSWORD ||
              process.env.APPN_PASSWORD ||
              ''
            ).replace(/\s+/g, '');

            const gmailUser =
              env.GMAIL_USER ||
              process.env.GMAIL_USER ||
              'mail.ricx@gmail.com';

            if (gmailPass) {
              try {
                console.info(`[Gmail SMTP Dispatch] Sending ${purpose} OTP code to ${email} via ${gmailUser}...`);
                const transporter = nodemailer.createTransport({
                  service: 'gmail',
                  auth: {
                    user: gmailUser,
                    pass: gmailPass,
                  },
                });

                const info = await transporter.sendMail({
                  from: `"Presenti" <${gmailUser}>`,
                  to: email,
                  subject:
                    subject ||
                    (purpose === 'SIGNUP'
                      ? `Welcome to Presenti — Your Verification Code: ${code}`
                      : `Presenti Security — Password Reset Code: ${code}`),
                  html,
                });

                console.info(`[Gmail SMTP Success] Delivered OTP code to ${email} (Message ID: ${info.messageId})`);
                return res.end(
                  JSON.stringify({
                    success: true,
                    id: info.messageId,
                    provider: 'Gmail',
                  })
                );
              } catch (gmailErr: any) {
                console.warn('[Gmail SMTP Error]:', gmailErr.message || gmailErr);
                // Fall through to Resend
              }
            }

            // 2. Secondary: Resend API
            const apiKey =
              env.RESEND_API_KEY ||
              env.VITE_RESEND_API_KEY ||
              process.env.RESEND_API_KEY ||
              process.env.VITE_RESEND_API_KEY;

            if (!apiKey) {
              console.warn('[Vite Auth Server] No email provider configured. Running in dev preview mode.');
              return res.end(
                JSON.stringify({
                  success: false,
                  devMode: true,
                  message: 'Neither GMAIL_APP_PASSWORD nor RESEND_API_KEY configured.',
                })
              );
            }

            console.info(`[Resend Dispatch] Sending ${purpose} OTP code to ${email}...`);
            const response = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey.trim()}`,
              },
              body: JSON.stringify({
                from: 'Presenti <onboarding@resend.dev>',
                to: [email],
                subject:
                  subject ||
                  (purpose === 'SIGNUP'
                    ? `Your Presenti Verification Code: ${code}`
                    : `Your Presenti Password Reset Code: ${code}`),
                html,
              }),
            });

            const data = (await response.json()) as any;
            if (!response.ok) {
              console.warn('[Resend API Error]:', data);
              return res.end(
                JSON.stringify({
                  success: false,
                  error: data.message || 'Resend email delivery failed',
                })
              );
            }

            console.info(`[Resend Success] Delivered verification email to ${email} (Message ID: ${data.id})`);
            return res.end(JSON.stringify({ success: true, id: data.id, provider: 'Resend' }));
          } catch (err: any) {
            console.error('[send-otp middleware error]:', err);
            res.statusCode = 500;
            return res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), wifiScanPlugin(), authEmailPlugin(env)],
  };
});
