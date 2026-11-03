/**
 * Presenti Branded HTML Email Template Generator
 * Designed strictly in accordance with design.md (ArtCraft Design System):
 * - Primary / Navy: #142748
 * - Accent / Blue: #2d81ff
 * - Base Surface / Warm Paper: #f2f1ee
 * - Neutral Borders: #e5e7eb
 * - High-Contrast Text: #142748
 * - Security Alert / Error: #d92d20
 * - Typography: Archivo (display), Inter (body), Geist Mono / ui-monospace (badges & codes)
 * - Shapes: Square corners (border-radius: 0px) per design.md specification
 */

export function renderEmailTemplate(
  code: string,
  purpose: 'SIGNUP' | 'RESET_PASSWORD',
  recipientEmail?: string
): string {
  const isSignup = purpose === 'SIGNUP';

  if (isSignup) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Presenti — Verify Your Email</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f2f1ee;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #142748;
      -webkit-font-smoothing: antialiased;
    }
    table {
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    .wrapper {
      width: 100%;
      background-color: #f2f1ee;
      padding: 48px 16px;
    }
    .card {
      max-width: 560px;
      margin: 0 auto;
      background-color: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 0px;
    }
    .header-bar {
      background-color: #142748;
      padding: 24px 36px;
      border-bottom: 2px solid #2d81ff;
    }
    .brand-title {
      font-family: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #f2f1ee;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin: 0;
    }
    .content {
      padding: 40px 36px;
    }
    .badge {
      display: inline-block;
      padding: 5px 10px;
      background-color: rgba(45, 129, 255, 0.08);
      border: 1px solid rgba(45, 129, 255, 0.25);
      border-radius: 0px;
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      color: #2d81ff;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 18px;
    }
    h1 {
      font-family: 'Archivo', 'Inter', -apple-system, sans-serif;
      font-size: 28px;
      font-weight: 700;
      color: #142748;
      letter-spacing: -0.8px;
      line-height: 1.2;
      margin: 0 0 16px 0;
    }
    p {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      color: #142748;
      margin: 0 0 20px 0;
    }
    .welcome-intro {
      color: #334155;
      font-size: 15px;
      line-height: 1.65;
      margin-bottom: 28px;
    }
    .code-box {
      background-color: #142748;
      border: 1px solid #142748;
      border-radius: 0px;
      padding: 28px 20px;
      text-align: center;
      margin: 30px 0;
    }
    .code-title {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #94a3b8;
      margin: 0 0 12px 0;
    }
    .code-digits {
      font-family: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 14px;
      color: #f2f1ee;
      padding-left: 14px;
      margin: 0;
      line-height: 1;
      user-select: all;
    }
    .code-expiry {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-top: 12px;
    }
    .roadmap-section {
      background-color: #f8fafc;
      border: 1px solid #e5e7eb;
      border-radius: 0px;
      padding: 20px 24px;
      margin: 28px 0;
    }
    .roadmap-title {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #142748;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin: 0 0 14px 0;
    }
    .step-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 12px;
      font-size: 13.5px;
      line-height: 1.5;
      color: #475569;
    }
    .step-number {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-weight: 700;
      color: #2d81ff;
      margin-right: 12px;
      flex-shrink: 0;
    }
    .disclaimer {
      font-size: 12.5px;
      color: #64748b;
      line-height: 1.55;
      border-top: 1px solid #e5e7eb;
      padding-top: 20px;
      margin-top: 28px;
      margin-bottom: 0;
    }
    .footer {
      background-color: #fafaf9;
      border-top: 1px solid #e5e7eb;
      padding: 24px 36px;
      font-size: 11.5px;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer-mono {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      color: #64748b;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table role="presentation" class="card" width="100%" align="center">
      <tr>
        <td class="header-bar">
          <span class="brand-title">PRESENTI • PROOF OF PRESENCE</span>
        </td>
      </tr>
      <tr>
        <td class="content">
        
          <h1>Welcome to Presenti</h1>
          <p class="welcome-intro">
            Welcome! You have initiated the creation of an administrative workspace on <strong>Presenti</strong> — the enterprise workforce attendance and physical presence verification ecosystem.
          </p>

          <p>
            Please use the 6-digit verification code below to verify your email address and proceed directly to branch onboarding:
          </p>

          <div class="code-box">
            <div class="code-title">YOUR 6-DIGIT VERIFICATION CODE</div>
            <div class="code-digits">${code}</div>
            <div class="code-expiry">Expires in 10 minutes • Single use only</div>
          </div>

          <div class="roadmap-section">
            <div class="roadmap-title">What happens next:</div>
            <table role="presentation" width="100%">
              <tr>
                <td style="padding-bottom: 10px; font-size: 13.5px; color: #475569; vertical-align: top;">
                  <strong style="color: #2d81ff; font-family: ui-monospace, monospace;">01.</strong> Enter this 6-digit code on the setup screen to verify this email address.
                </td>
              </tr>
              <tr>
                <td style="padding-bottom: 10px; font-size: 13.5px; color: #475569; vertical-align: top;">
                  <strong style="color: #2d81ff; font-family: ui-monospace, monospace;">02.</strong> Complete your Organization Onboarding (operating hours, arrival cutoff, and satellite geofence perimeter).
                </td>
              </tr>
              <tr>
                <td style="font-size: 13.5px; color: #475569; vertical-align: top;">
                  <strong style="color: #2d81ff; font-family: ui-monospace, monospace;">03.</strong> Connect your workforce roster and stream verified on-premise attendance live.
                </td>
              </tr>
            </table>
          </div>

          <p class="disclaimer">
            If you did not request to create an administrator workspace on Presenti, you can safely ignore this email. No account will be activated without this verification code.
          </p>
        </td>
      </tr>
      <tr>
        <td class="footer">
          <strong>Presenti Workforce Ecosystem</strong><br>
          Zero-Proxy Biometric Verification & Physical Presence Anchors<br>
          ${recipientEmail ? `This invitation was dispatched to <code>${recipientEmail}</code>.<br>` : ''}
          <div class="footer-mono">&copy; ${new Date().getFullYear()} Presenti Platform • All rights reserved.</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
  }

  // Password Reset Template
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Presenti Security — Reset Your Password</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f2f1ee;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #142748;
      -webkit-font-smoothing: antialiased;
    }
    table {
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    .wrapper {
      width: 100%;
      background-color: #f2f1ee;
      padding: 48px 16px;
    }
    .card {
      max-width: 560px;
      margin: 0 auto;
      background-color: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 0px;
    }
    .header-bar {
      background-color: #142748;
      padding: 24px 36px;
      border-bottom: 2px solid #2d81ff;
    }
    .brand-title {
      font-family: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #f2f1ee;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin: 0;
    }
    .content {
      padding: 40px 36px;
    }
    .badge {
      display: inline-block;
      padding: 5px 10px;
      background-color: rgba(217, 45, 32, 0.08);
      border: 1px solid rgba(217, 45, 32, 0.25);
      border-radius: 0px;
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      color: #d92d20;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 18px;
    }
    h1 {
      font-family: 'Archivo', 'Inter', -apple-system, sans-serif;
      font-size: 28px;
      font-weight: 700;
      color: #142748;
      letter-spacing: -0.8px;
      line-height: 1.2;
      margin: 0 0 16px 0;
    }
    p {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      color: #142748;
      margin: 0 0 20px 0;
    }
    .code-box {
      background-color: #142748;
      border: 1px solid #142748;
      border-radius: 0px;
      padding: 28px 20px;
      text-align: center;
      margin: 30px 0;
    }
    .code-title {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #94a3b8;
      margin: 0 0 12px 0;
    }
    .code-digits {
      font-family: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 14px;
      color: #f2f1ee;
      padding-left: 14px;
      margin: 0;
      line-height: 1;
      user-select: all;
    }
    .code-expiry {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-top: 12px;
    }
    .security-alert {
      background-color: #fef2f2;
      border-left: 3px solid #d92d20;
      padding: 16px 20px;
      margin: 28px 0;
      border-radius: 0px;
    }
    .security-alert-title {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #d92d20;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin: 0 0 6px 0;
    }
    .security-alert-text {
      font-size: 13.5px;
      color: #7f1d1d;
      line-height: 1.55;
      margin: 0;
    }
    .disclaimer {
      font-size: 12.5px;
      color: #64748b;
      line-height: 1.55;
      border-top: 1px solid #e5e7eb;
      padding-top: 20px;
      margin-top: 28px;
      margin-bottom: 0;
    }
    .footer {
      background-color: #fafaf9;
      border-top: 1px solid #e5e7eb;
      padding: 24px 36px;
      font-size: 11.5px;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer-mono {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      color: #64748b;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table role="presentation" class="card" width="100%" align="center">
      <tr>
        <td class="header-bar">
          <span class="brand-title">PRESENTI • SECURITY COMMAND</span>
        </td>
      </tr>
      <tr>
        <td class="content">
          <div class="badge">SECURITY • PASSWORD RESET</div>
          <h1>Reset Administrator Password</h1>
          <p>
            We received a request to reset the administrator password for your Presenti workspace. Use the 6-digit authorization code below to set a new password:
          </p>

          <div class="code-box">
            <div class="code-title">AUTHORIZATION CODE</div>
            <div class="code-digits">${code}</div>
            <div class="code-expiry">Expires in 10 minutes • Single use only</div>
          </div>

          <div class="security-alert">
            <div class="security-alert-title">Critical Security Warning</div>
            <div class="security-alert-text">
              Never share this reset code with anyone. Presenti administrators or support will never ask you for this code. Your existing password remains active until you authorize a change with this code.
            </div>
          </div>

          <p class="disclaimer">
            If you did not request this password reset, someone may have entered your email address by mistake or may be attempting unauthorized access. You can safely ignore this email, or check your account security.
          </p>
        </td>
      </tr>
      <tr>
        <td class="footer">
          <strong>Presenti Workforce Ecosystem</strong><br>
          Zero-Proxy Biometric Verification & Physical Presence Anchors<br>
          ${recipientEmail ? `This security notice was dispatched to <code>${recipientEmail}</code>.<br>` : ''}
          <div class="footer-mono">&copy; ${new Date().getFullYear()} Presenti Platform • All rights reserved.</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Presenti Branded HTML Welcome Email Generator
 * Dispatched immediately after successful account creation (Google OAuth or Email/Password)
 */
export function renderWelcomeEmail(
  name: string,
  role: 'ADMIN' | 'WORKER',
  recipientEmail?: string
): string {
  const isAdmin = role === 'ADMIN';
  const displayName = name?.trim() || (isAdmin ? 'Administrator' : 'Workforce Member');

  const roadmapHtml = isAdmin
    ? `
      <div class="roadmap">
        <div class="roadmap-title">NEXT STEPS TO ACTIVATE YOUR WORKSPACE:</div>
        <div class="step-item">
          <div class="step-num">1</div>
          <div class="step-text">
            <strong>Configure Departments & Units</strong><br>
            Define workforce teams, shift hours, and grace-period attendance rules.
          </div>
        </div>
        <div class="step-item">
          <div class="step-num">2</div>
          <div class="step-text">
            <strong>Calibrate Premises Presence Anchors</strong><br>
            Open the Presenti Mobile App on-site to pinpoint GPS satellite boundaries and office Wi-Fi beacons.
          </div>
        </div>
        <div class="step-item">
          <div class="step-num">3</div>
          <div class="step-text">
            <strong>Enroll Your Workforce</strong><br>
            Share your Organization Code with workers for tamper-proof hardware binding and face verification.
          </div>
        </div>
      </div>
    `
    : `
      <div class="roadmap">
        <div class="roadmap-title">NEXT STEPS FOR WORKFORCE CLOCK-IN:</div>
        <div class="step-item">
          <div class="step-num">1</div>
          <div class="step-text">
            <strong>Open the Presenti Mobile App</strong><br>
            Launch the app on your smartphone with Location (GPS) and Wi-Fi enabled.
          </div>
        </div>
        <div class="step-item">
          <div class="step-num">2</div>
          <div class="step-text">
            <strong>Pair with Your Organization</strong><br>
            Enter the Organization Code provided by your manager to link your branch.
          </div>
        </div>
        <div class="step-item">
          <div class="step-num">3</div>
          <div class="step-text">
            <strong>Record Verified Presence</strong><br>
            Clock in with 1-tap whenever you arrive on-site within your workplace boundary.
          </div>
        </div>
      </div>
    `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Presenti — ${isAdmin ? 'Organization Workspace' : 'Workforce Account'} Activated</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f2f1ee;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #142748;
      -webkit-font-smoothing: antialiased;
    }
    table {
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    .wrapper {
      width: 100%;
      background-color: #f2f1ee;
      padding: 48px 16px;
    }
    .card {
      max-width: 560px;
      margin: 0 auto;
      background-color: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 0px;
    }
    .header-bar {
      background-color: #142748;
      padding: 24px 36px;
      border-bottom: 2px solid #2d81ff;
    }
    .brand-title {
      font-family: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #f2f1ee;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin: 0;
    }
    .content {
      padding: 40px 36px;
    }
    .badge {
      display: inline-block;
      padding: 5px 10px;
      background-color: rgba(45, 129, 255, 0.08);
      border: 1px solid rgba(45, 129, 255, 0.25);
      border-radius: 0px;
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      font-weight: 700;
      color: #2d81ff;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 18px;
    }
    h1 {
      font-family: 'Archivo', 'Inter', -apple-system, sans-serif;
      font-size: 28px;
      font-weight: 700;
      color: #142748;
      letter-spacing: -0.8px;
      line-height: 1.2;
      margin: 0 0 16px 0;
    }
    p {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      color: #142748;
      margin: 0 0 20px 0;
    }
    .welcome-banner {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 4px solid #2d81ff;
      padding: 18px 20px;
      margin: 24px 0;
    }
    .welcome-role {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #2d81ff;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-bottom: 4px;
    }
    .welcome-text {
      font-size: 14px;
      color: #334155;
      line-height: 1.5;
      margin: 0;
    }
    .roadmap {
      background-color: #fafaf9;
      border: 1px solid #e5e7eb;
      padding: 22px;
      margin: 28px 0;
    }
    .roadmap-title {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10.5px;
      font-weight: 700;
      color: #64748b;
      letter-spacing: 0.06em;
      margin-bottom: 16px;
    }
    .step-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 14px;
    }
    .step-item:last-child {
      margin-bottom: 0;
    }
    .step-num {
      width: 22px;
      height: 22px;
      background-color: #142748;
      color: #ffffff;
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-right: 12px;
      flex-shrink: 0;
      text-align: center;
      line-height: 22px;
    }
    .step-text {
      font-size: 13.5px;
      line-height: 1.5;
      color: #142748;
    }
    .footer {
      background-color: #fafaf9;
      border-top: 1px solid #e5e7eb;
      padding: 24px 36px;
      font-size: 11.5px;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer-mono {
      font-family: 'Geist Mono', ui-monospace, monospace;
      font-size: 10px;
      color: #64748b;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table role="presentation" class="card" width="100%" align="center">
      <tr>
        <td class="header-bar">
          <span class="brand-title">PRESENTI • WORKFORCE COMMAND</span>
        </td>
      </tr>
      <tr>
        <td class="content">
          <div class="badge">${isAdmin ? 'ADMINISTRATOR WORKSPACE' : 'WORKFORCE ACCOUNT'}</div>
          <h1>Welcome to Presenti, ${displayName}!</h1>
          <p>
            ${
              isAdmin
                ? 'Your organization administrator account has been successfully configured. You now have full access to configure workforce shifts, monitor real-time presence telemetry, and calibrate premises boundaries.'
                : 'Your workforce account is activated. You are now connected to the Presenti Proof-of-Presence ecosystem for verified, fraud-free on-premise attendance.'
            }
          </p>

          <div class="welcome-banner">
            <div class="welcome-role">${isAdmin ? 'ROLE: WORKSPACE ADMINISTRATOR' : 'ROLE: WORKFORCE MEMBER'}</div>
            <div class="welcome-text">
              Signed in as <strong>${recipientEmail || 'your verified email'}</strong>. Your presence records are secured with cryptographic hardware isolation.
            </div>
          </div>

          ${roadmapHtml}

          <p style="font-size: 13.5px; color: #64748b; margin-top: 24px; margin-bottom: 0;">
            Need help or have questions? Reach out anytime to our team at support@presenti.app.
          </p>
        </td>
      </tr>
      <tr>
        <td class="footer">
          <strong>Presenti Workforce Ecosystem</strong><br>
          Zero-Proxy Biometric Verification &amp; Physical Presence Anchors<br>
          ${recipientEmail ? `This welcome notice was dispatched to <code>${recipientEmail}</code>.<br>` : ''}
          <div class="footer-mono">&copy; ${new Date().getFullYear()} Presenti Platform • All rights reserved.</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

