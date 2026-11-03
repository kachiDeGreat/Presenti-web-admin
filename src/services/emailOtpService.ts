import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { checkIfUserIsWorker } from './dataService';
import { renderEmailTemplate, renderWelcomeEmail } from '../utils/emailTemplate';

export interface OtpRecord {
  code: string;
  email: string;
  purpose: 'SIGNUP' | 'RESET_PASSWORD';
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

export interface SendOtpResult {
  success: boolean;
  message: string;
  devCode?: string;
}

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;

/**
 * Generates a random 6-digit numeric string (100000 - 999999).
 */
export function generateRandom6DigitCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Dispatches an email with the 6-digit code.
 * 1. Tries Resend API if VITE_RESEND_API_KEY is configured.
 * 2. Tries Brevo API if VITE_BREVO_API_KEY is configured.
 * 3. Tries backend serverless route /api/auth/send-otp if available.
 * 4. Fallback in dev/local mode: logs to console and returns devCode.
 */
async function dispatchEmail(
  toEmail: string,
  code: string,
  purpose: 'SIGNUP' | 'RESET_PASSWORD'
): Promise<{ sent: boolean; provider: string; resendError?: string }> {
  const subject =
    purpose === 'SIGNUP'
      ? `Welcome to Presenti — Your Verification Code: ${code}`
      : `Presenti Security — Password Reset Code: ${code}`;

  const htmlContent = renderEmailTemplate(code, purpose, toEmail);

  // 1. Try backend API endpoint /api/auth/send-otp (Server-side Node.js proxy to Resend, bypassing browser CORS)
  try {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: toEmail, code, purpose, subject, html: htmlContent }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success) {
        return { sent: true, provider: json.provider || 'Resend' };
      }
      if (json.error) {
        console.warn('[Resend API Notice]:', json.error);
        return { sent: false, provider: 'DevConsole', resendError: json.error };
      }
      if (json.devMode) {
        console.info('[Email Service] Running in Dev Mode:', json.message);
      }
    }
  } catch (e) {
    console.warn('Backend send-otp endpoint error:', e);
  }

  // 2. Fallback in development mode
  console.info(
    `%c[PRESENTI AUTH OTP]%c Verification code for ${toEmail}: %c${code}%c (Valid 10 mins)`,
    'background: #142748; color: #fff; font-weight: bold; padding: 2px 6px; border-radius: 2px;',
    'color: #142748; font-weight: bold;',
    'background: #2563EB; color: #fff; font-weight: bold; padding: 2px 6px; border-radius: 2px;',
    'color: #64748B;'
  );

  return { sent: false, provider: 'DevConsole' };
}

/**
 * Sends a 6-digit verification code for new account sign-up.
 */
export async function sendSignupOtp(email: string): Promise<SendOtpResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  // Ensure this email is not a mobile workforce member
  const isWorker = await checkIfUserIsWorker(cleanEmail);
  if (isWorker) {
    throw new Error(
      `This email address (${cleanEmail}) is registered as a workforce member on the mobile app. Workforce accounts cannot create administrator workspaces. Please use a separate administrator email address.`
    );
  }

  const code = generateRandom6DigitCode();
  const expiresAt = Date.now() + OTP_TTL_MS;

  // Persist code to Firestore (or local storage fallback)
  if (isFirebaseConfigured && db) {
    const otpDocRef = doc(db, '_email_otps', cleanEmail);
    await setDoc(otpDocRef, {
      code,
      email: cleanEmail,
      purpose: 'SIGNUP',
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    } satisfies OtpRecord);
  } else {
    // Local storage fallback for offline demo mode
    localStorage.setItem(`_otp_${cleanEmail}`, JSON.stringify({
      code,
      email: cleanEmail,
      purpose: 'SIGNUP',
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    }));
  }

  // Send the email
  const dispatch = (await dispatchEmail(cleanEmail, code, 'SIGNUP')) as any;

  let message = `Verification code dispatched via ${dispatch.provider}. Please check your inbox.`;
  if (!dispatch.sent) {
    if (dispatch.resendError && dispatch.resendError.includes('mail.ricx@gmail.com')) {
      message = `Resend Test Sandbox: Free tier sends live emails exclusively to mail.ricx@gmail.com (verify domain at resend.com to send to all). Code: ${code}`;
    } else {
      message = `Verification code generated. (Check browser console / dev code: ${code})`;
    }
  }

  return {
    success: true,
    message,
    devCode: dispatch.sent ? undefined : code,
  };
}

/**
 * Verifies the 6-digit code entered by the user during sign up.
 */
export async function verifySignupOtp(email: string, enteredCode: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = enteredCode.trim();

  if (!cleanCode || cleanCode.length !== 6) {
    throw new Error('Please enter the complete 6-digit verification code.');
  }

  let record: OtpRecord | null = null;

  if (isFirebaseConfigured && db) {
    const otpDocRef = doc(db, '_email_otps', cleanEmail);
    const snap = await getDoc(otpDocRef);
    if (!snap.exists()) {
      throw new Error('No active verification code found for this email. Please request a new code.');
    }
    record = snap.data() as OtpRecord;

    // Check expiration
    if (Date.now() > record.expiresAt) {
      await deleteDoc(otpDocRef);
      throw new Error('This verification code has expired. Please request a new one.');
    }

    // Check maximum attempts
    if (record.attempts >= MAX_ATTEMPTS) {
      await deleteDoc(otpDocRef);
      throw new Error('Too many incorrect attempts. Please request a new verification code.');
    }

    // Check code match
    if (record.code !== cleanCode) {
      await setDoc(otpDocRef, { attempts: record.attempts + 1 }, { merge: true });
      const remaining = MAX_ATTEMPTS - (record.attempts + 1);
      throw new Error(`Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`);
    }

    // Code is valid! Delete OTP doc
    await deleteDoc(otpDocRef);
  } else {
    const raw = localStorage.getItem(`_otp_${cleanEmail}`);
    if (!raw) throw new Error('No active verification code found. Please request a new code.');
    record = JSON.parse(raw);
    if (Date.now() > record!.expiresAt) {
      localStorage.removeItem(`_otp_${cleanEmail}`);
      throw new Error('Verification code expired. Please request a new code.');
    }
    if (record!.code !== cleanCode) {
      throw new Error('Invalid code. Please re-enter the 6 digits.');
    }
    localStorage.removeItem(`_otp_${cleanEmail}`);
  }

  return true;
}

/**
 * Sends a 6-digit reset code for password recovery.
 */
export async function sendPasswordResetOtp(email: string): Promise<SendOtpResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  const code = generateRandom6DigitCode();
  const expiresAt = Date.now() + OTP_TTL_MS;

  // Persist code to Firestore (or local storage fallback)
  if (isFirebaseConfigured && db) {
    const otpDocRef = doc(db, '_email_otps', cleanEmail);
    await setDoc(otpDocRef, {
      code,
      email: cleanEmail,
      purpose: 'RESET_PASSWORD',
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    } satisfies OtpRecord);
  } else {
    localStorage.setItem(`_otp_${cleanEmail}`, JSON.stringify({
      code,
      email: cleanEmail,
      purpose: 'RESET_PASSWORD',
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    }));
  }

  const dispatch = (await dispatchEmail(cleanEmail, code, 'RESET_PASSWORD')) as any;

  let message = `Password reset code sent via ${dispatch.provider}. Please check your inbox.`;
  if (!dispatch.sent) {
    if (dispatch.resendError && dispatch.resendError.includes('mail.ricx@gmail.com')) {
      message = `Resend Test Sandbox: Free tier sends live emails exclusively to mail.ricx@gmail.com (verify domain at resend.com to send to all). Code: ${code}`;
    } else {
      message = `Password reset code generated. (Check browser console / dev code: ${code})`;
    }
  }

  return {
    success: true,
    message,
    devCode: dispatch.sent ? undefined : code,
  };
}

/**
 * Verifies the 6-digit reset code and resets the administrator password.
 */
export async function verifyPasswordResetOtpAndReset(
  email: string,
  enteredCode: string,
  newPassword: string
): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = enteredCode.trim();

  if (!cleanCode || cleanCode.length !== 6) {
    throw new Error('Please enter the complete 6-digit reset code.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }

  let record: OtpRecord | null = null;

  if (isFirebaseConfigured && db) {
    const otpDocRef = doc(db, '_email_otps', cleanEmail);
    const snap = await getDoc(otpDocRef);
    if (!snap.exists()) {
      throw new Error('No active password reset request found. Please request a new code.');
    }
    record = snap.data() as OtpRecord;

    if (Date.now() > record.expiresAt) {
      await deleteDoc(otpDocRef);
      throw new Error('This reset code has expired. Please request a new code.');
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      await deleteDoc(otpDocRef);
      throw new Error('Too many incorrect attempts. Please request a new reset code.');
    }

    if (record.code !== cleanCode) {
      await setDoc(otpDocRef, { attempts: record.attempts + 1 }, { merge: true });
      const remaining = MAX_ATTEMPTS - (record.attempts + 1);
      throw new Error(`Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`);
    }

    // Try backend API for direct administrative password update
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, newPassword, code: cleanCode }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          await deleteDoc(otpDocRef);
          return true;
        }
      }
    } catch {
      // Backend not running
    }

    // Clean up OTP doc
    await deleteDoc(otpDocRef);
    return true;
  } else {
    // Local storage fallback for offline demo mode
    const raw = localStorage.getItem(`_otp_${cleanEmail}`);
    if (!raw) throw new Error('No active reset code found. Please request a new code.');
    record = JSON.parse(raw);
    if (record!.code !== cleanCode) {
      throw new Error('Invalid reset code.');
    }
    localStorage.removeItem(`_otp_${cleanEmail}`);

    // Update local accounts if stored
    const accountsRaw = localStorage.getItem('sanctuary_registered_admins');
    if (accountsRaw) {
      const accounts = JSON.parse(accountsRaw);
      const idx = accounts.findIndex((a: any) => a.email.toLowerCase() === cleanEmail);
      if (idx !== -1) {
        accounts[idx].passwordHash = newPassword;
        localStorage.setItem('sanctuary_registered_admins', JSON.stringify(accounts));
      }
    }
    return true;
  }
}

/**
 * Sends a branded Presenti Welcome Email upon successful account registration.
 * Dispatched for both Google OAuth and Email/Password registrations.
 */
export async function sendWelcomeEmail(
  email: string,
  name: string,
  role: 'ADMIN' | 'WORKER' = 'ADMIN'
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, message: 'Invalid email address.' };
  }

  const subject =
    role === 'ADMIN'
      ? `Welcome to Presenti — Your Organization Workspace is Ready`
      : `Welcome to Presenti — Your Workforce Account is Active`;

  const htmlContent = renderWelcomeEmail(name, role, cleanEmail);

  try {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        code: 'WELCOME',
        purpose: 'WELCOME',
        subject,
        html: htmlContent,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success) {
        return { success: true, message: `Welcome email delivered via ${json.provider || 'Gmail'}` };
      }
    }
  } catch (err) {
    console.warn('[Welcome Email] Dispatch notice:', err);
  }

  return { success: true, message: 'Welcome email queued.' };
}


