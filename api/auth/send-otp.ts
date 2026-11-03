import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: 'Method not allowed' }));
  }

  res.setHeader('Content-Type', 'application/json');

  try {
    const { email, code, purpose, subject, html } = req.body || {};

    // 1. Primary: Try Gmail SMTP if app password configured (Delivers to any email worldwide without custom domain)
    const gmailPass = (
      process.env.GMAIL_APP_PASSWORD ||
      process.env.APPN_PASSWORD ||
      ''
    ).replace(/\s+/g, '');

    const gmailUser = process.env.GMAIL_USER || 'mail.ricx@gmail.com';

    if (gmailPass) {
      try {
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

        return res.status(200).json({
          success: true,
          id: info.messageId,
          provider: 'Gmail',
        });
      } catch (gmailErr: any) {
        console.warn('[Vercel Serverless Gmail SMTP Error]:', gmailErr.message || gmailErr);
        // Fall through to Resend
      }
    }

    // 2. Secondary: Resend API
    const apiKey = process.env.RESEND_API_KEY || process.env.VITE_RESEND_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: 'No email service configured (set GMAIL_APP_PASSWORD or RESEND_API_KEY).',
      });
    }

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
            ? `Welcome to Presenti — Your Verification Code: ${code}`
            : `Presenti Security — Password Reset Code: ${code}`),
        html,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: data.message || 'Resend delivery failed',
      });
    }

    return res.status(200).json({ success: true, id: data.id, provider: 'Resend' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
}


