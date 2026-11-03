import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wifi,
  MapPin,
  FileSpreadsheet,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  KeyRound,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext";
import {
  sendSignupOtp,
  verifySignupOtp,
  sendPasswordResetOtp,
  verifyPasswordResetOtpAndReset,
  sendWelcomeEmail,
} from "../services/emailOtpService";
import styles from "./AuthPage.module.css";

type AuthMode =
  | "LOGIN"
  | "REGISTER"
  | "VERIFY_OTP"
  | "FORGOT_PASSWORD"
  | "RESET_PASSWORD_OTP";

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>("LOGIN");
  const [activeSlide, setActiveSlide] = useState(0);

  // Form states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [resetEmail, setResetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  // 6-Digit OTP State
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resendTimer, setResendTimer] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [hasOtpError, setHasOtpError] = useState(false);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const { user, church, loading, signInWithGoogle, login, registerAdmin } =
    useAuth();
  const navigate = useNavigate();

  // Active Session Guard: Auto-redirect if user already has an active authenticated session
  useEffect(() => {
    if (isGoogleLoading || isSubmitting) return;

    if (!loading && user) {
      if (church) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/onboarding", { replace: true });
      }
    }
  }, [user, church, loading, navigate, isGoogleLoading, isSubmitting]);

  // Showcase Carousel interval
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 3);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  // Resend Countdown Timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Focus first OTP input when entering OTP screen
  useEffect(() => {
    if (mode === "VERIFY_OTP" || mode === "RESET_PASSWORD_OTP") {
      const timer = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  // Auto-Submit 6-Digit OTP Verification
  const handleAutoSubmitOtp = async (code: string) => {
    if (isSubmitting || code.length !== 6) return;

    if (mode === "VERIFY_OTP") {
      setIsSubmitting(true);
      setHasOtpError(false);
      try {
        // Step A: Verify the 6-digit code in Firestore/API
        await verifySignupOtp(regEmail, code);

        // Step B: Create Firebase Auth Account
        await registerAdmin(regEmail, regPassword, regName);

        // Step C: Send Branded Welcome Email
        sendWelcomeEmail(regEmail, regName, 'ADMIN').catch((e) =>
          console.warn('[Welcome Email] Dispatch notice:', e)
        );

        toast.success("Email verified successfully! Starting organization onboarding...");
        navigate("/onboarding", { replace: true });
      } catch (err: any) {
        console.error("Verification failed:", err);
        setHasOtpError(true);
        toast.error(err?.message || "Invalid or expired verification code. Please check and try again.");
        // Clear all digits and refocus first input so user can instantly retry
        setOtpDigits(["", "", "", "", "", ""]);
        setTimeout(() => {
          setHasOtpError(false);
          otpInputRefs.current[0]?.focus();
        }, 500);
      } finally {
        setIsSubmitting(false);
      }
    } else if (mode === "RESET_PASSWORD_OTP") {
      if (!newPassword || newPassword.length < 6 || newPassword !== confirmNewPassword) {
        // If password fields are not filled yet, don't auto-submit; focus new password field
        return;
      }

      setIsSubmitting(true);
      setHasOtpError(false);
      try {
        await verifyPasswordResetOtpAndReset(resetEmail, code, newPassword);
        toast.success("Password reset successfully! Please sign in with your new password.");
        setLoginEmail(resetEmail);
        setLoginPassword("");
        setMode("LOGIN");
      } catch (err: any) {
        console.error("Reset password failed:", err);
        setHasOtpError(true);
        toast.error(err?.message || "Invalid or expired reset code. Please check and try again.");
        setOtpDigits(["", "", "", "", "", ""]);
        setTimeout(() => {
          setHasOtpError(false);
          otpInputRefs.current[0]?.focus();
        }, 500);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  // Handle OTP Digit Input typing, auto-focus & auto-submission
  const handleOtpChange = (index: number, value: string) => {
    if (isSubmitting) return;

    const cleanDigits = value.replace(/\D/g, "");
    if (cleanDigits.length > 1) {
      const nextDigits = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) {
        if (cleanDigits[i]) {
          nextDigits[i] = cleanDigits[i];
        }
      }
      setOtpDigits(nextDigits);
      const nextFocus = Math.min(cleanDigits.length, 5);
      otpInputRefs.current[nextFocus]?.focus();

      const fullCode = nextDigits.join("");
      if (fullCode.length === 6) {
        handleAutoSubmitOtp(fullCode);
      }
      return;
    }

    const singleDigit = cleanDigits.slice(-1);
    const nextDigits = [...otpDigits];
    nextDigits[index] = singleDigit;
    setOtpDigits(nextDigits);

    // Auto-advance to next input if digit entered
    if (singleDigit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 digits are entered
    const fullCode = nextDigits.join("");
    if (fullCode.length === 6 && !nextDigits.includes("")) {
      handleAutoSubmitOtp(fullCode);
    }
  };

  // Handle Clipboard Paste across the 6 inputs
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    e.preventDefault();
    const pastedText = e.clipboardData.getData("text");
    const cleanDigits = pastedText.replace(/\D/g, "").slice(0, 6);
    if (!cleanDigits) return;

    const nextDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < cleanDigits.length; i++) {
      nextDigits[i] = cleanDigits[i];
    }
    setOtpDigits(nextDigits);

    if (cleanDigits.length === 6) {
      otpInputRefs.current[5]?.focus();
      handleAutoSubmitOtp(cleanDigits);
    } else {
      otpInputRefs.current[cleanDigits.length]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (isSubmitting) return;

    if (e.key === "Backspace") {
      if (!otpDigits[index] && index > 0) {
        const nextDigits = [...otpDigits];
        nextDigits[index - 1] = "";
        setOtpDigits(nextDigits);
        otpInputRefs.current[index - 1]?.focus();
      } else {
        const nextDigits = [...otpDigits];
        nextDigits[index] = "";
        setOtpDigits(nextDigits);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  // Google Sign-In Handler
  const handleGoogleSignIn = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsGoogleLoading(true);

    try {
      const result = await signInWithGoogle();
      if (result.churchExists) {
        toast.success(
          "Google authentication verified. Opening attendance dashboard..."
        );
        navigate("/dashboard", { replace: true });
      } else {
        toast.info(
          "Google account verified. Starting step-by-step branch onboarding..."
        );
        navigate("/onboarding", { replace: true });
      }
    } catch (err: unknown) {
      console.error("Google sign-in error:", err);
      if (err && typeof err === "object" && "code" in err) {
        const fbErr = err as { code: string; message: string };
        if (fbErr.code === "auth/popup-blocked") {
          toast.warn(
            "The sign-in popup was blocked by your browser. Please allow popups."
          );
        } else if (fbErr.code === "auth/unauthorized-domain") {
          toast.error(
            "Domain not authorized in Firebase Console > Authentication > Settings > Authorized domains."
          );
        } else if (
          fbErr.code === "auth/popup-closed-by-user" ||
          fbErr.code === "auth/cancelled-popup-request"
        ) {
          // Closed by user, quiet reset
        } else {
          toast.error(fbErr.message || "Google sign-in encountered an issue.");
        }
      } else if (err instanceof Error) {
        toast.error(err.message);
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // 1. Handle Email & Password Login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      toast.warn("Please enter both your email address and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(loginEmail, loginPassword);
      if (res.churchExists) {
        toast.success("Welcome back! Loading attendance dashboard...");
        navigate("/dashboard", { replace: true });
      } else {
        toast.info("Welcome! Let's configure your organization workspace.");
        navigate("/onboarding", { replace: true });
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      const code = err?.code;
      if (
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential" ||
        code === "auth/user-not-found"
      ) {
        toast.error("Invalid email or password. Please verify your credentials.");
      } else if (code === "auth/too-many-requests") {
        toast.error("Too many failed attempts. Please reset your password or try again later.");
      } else {
        toast.error(err?.message || "Failed to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Step 1: Send Signup Verification Code
  const handleStartRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      toast.warn("Please enter your administrator full name.");
      return;
    }
    if (!regEmail.trim() || !regEmail.includes("@")) {
      toast.warn("Please enter a valid work email address.");
      return;
    }
    if (regPassword.length < 6) {
      toast.warn("Password must be at least 6 characters long.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      toast.error("Passwords do not match. Please re-enter matching passwords.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await sendSignupOtp(regEmail);
      toast.success(result.message);
      if (result.devCode) {
        toast.info(`DEV DEMO OTP: ${result.devCode}`, { autoClose: 10000 });
      }
      setResendTimer(45);
      setOtpDigits(["", "", "", "", "", ""]);
      setMode("VERIFY_OTP");
    } catch (err: any) {
      console.error("Failed to send signup OTP:", err);
      toast.error(err?.message || "Failed to send verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Step 2: Verify Code and Create Account (Form Submit / Button fallback)
  const handleVerifyOtpAndCreateAccount = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const enteredCode = otpDigits.join("");
    if (enteredCode.length !== 6) {
      toast.warn("Please enter all 6 digits of the verification code.");
      return;
    }
    await handleAutoSubmitOtp(enteredCode);
  };

  // 3. Step 1: Request Password Reset Code
  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !resetEmail.includes("@")) {
      toast.warn("Please enter your registered work email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await sendPasswordResetOtp(resetEmail);
      toast.success(result.message);
      if (result.devCode) {
        toast.info(`DEV DEMO RESET OTP: ${result.devCode}`, { autoClose: 10000 });
      }
      setResendTimer(45);
      setOtpDigits(["", "", "", "", "", ""]);
      setMode("RESET_PASSWORD_OTP");
    } catch (err: any) {
      console.error("Failed to request reset OTP:", err);
      toast.error(err?.message || "Failed to send password reset code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Step 2: Verify Reset Code & Commit New Password
  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredCode = otpDigits.join("");
    if (enteredCode.length !== 6) {
      toast.warn("Please enter all 6 digits of the reset code.");
      return;
    }
    if (newPassword.length < 6) {
      toast.warn("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setHasOtpError(false);
    try {
      await verifyPasswordResetOtpAndReset(resetEmail, enteredCode, newPassword);
      toast.success("Password reset successfully! Please sign in with your new password.");
      setLoginEmail(resetEmail);
      setLoginPassword("");
      setMode("LOGIN");
    } catch (err: any) {
      console.error("Reset password failed:", err);
      setHasOtpError(true);
      toast.error(err?.message || "Invalid or expired reset code. Please check and retry.");
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => {
        setHasOtpError(false);
        otpInputRefs.current[0]?.focus();
      }, 500);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resend OTP Code
  const handleResendCode = async () => {
    if (resendTimer > 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (mode === "VERIFY_OTP") {
        const res = await sendSignupOtp(regEmail);
        toast.success(res.message);
        if (res.devCode) toast.info(`DEV OTP: ${res.devCode}`, { autoClose: 10000 });
      } else if (mode === "RESET_PASSWORD_OTP") {
        const res = await sendPasswordResetOtp(resetEmail);
        toast.success(res.message);
        if (res.devCode) toast.info(`DEV OTP: ${res.devCode}`, { autoClose: 10000 });
      }
      setResendTimer(45);
    } catch (err: any) {
      toast.error(err?.message || "Failed to resend code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div
        className={styles.splitLayout}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          backgroundColor: "#F8FAFC",
        }}
      >
        <div style={{ color: "#64748B", fontSize: "0.925rem", fontWeight: 500 }}>
          Checking active session...
        </div>
      </div>
    );
  }

  return (
    <div className={styles.splitLayout}>
      {/* Left Pane: Auth Forms */}
      <div className={styles.formPane}>
        {/* Brand Header */}
        <div className={styles.brandHeader}>
          <img
            src="/image/app-icon.png"
            alt="Presenti"
            className={styles.brandIcon}
          />
          <div className={styles.brandTitleGroup}>
            <span className={styles.brandName}>Presenti</span>
            <span className={styles.brandBadge}>Workforce Verification</span>
          </div>
        </div>

        {/* Form Body */}
        <div className={styles.formContent}>
          {/* Top Switcher Tabs (Login vs Register) */}
          {(mode === "LOGIN" || mode === "REGISTER") && (
            <div className={styles.tabsContainer}>
              <button
                type="button"
                onClick={() => setMode("LOGIN")}
                className={`${styles.tabBtn} ${
                  mode === "LOGIN" ? styles.tabBtnActive : ""
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("REGISTER")}
                className={`${styles.tabBtn} ${
                  mode === "REGISTER" ? styles.tabBtnActive : ""
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 1: SIGN IN                                                */}
          {/* ============================================================== */}
          {mode === "LOGIN" && (
            <>
              <div className={styles.titleBlock}>
                <h1>Welcome back</h1>
                <p>
                  Sign in to manage your organization attendance and presence
                  verification.
                </p>
              </div>

              <form onSubmit={handleEmailLogin} className={styles.authForm}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Work Email Address</label>
                  <div className={styles.inputWrapper}>
                    <Mail size={18} className={styles.inputIcon} />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      autoComplete="email"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <div className={styles.inputLabelRow}>
                    <label className={styles.inputLabel}>Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(loginEmail);
                        setMode("FORGOT_PASSWORD");
                      }}
                      className={styles.forgotLink}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      autoComplete="current-password"
                      className={styles.inputField}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      className={styles.passwordToggleBtn}
                      title={showLoginPassword ? "Hide password" : "Show password"}
                    >
                      {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isGoogleLoading}
                  className={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In to Dashboard"
                  )}
                </button>
              </form>

              <div className={styles.dividerRow}>
                <span className={styles.dividerLine} />
                <span className={styles.dividerText}>OR</span>
                <span className={styles.dividerLine} />
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || isSubmitting}
                className={styles.googleBtn}
              >
                <svg className={styles.googleIcon} viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>
                  {isGoogleLoading
                    ? "Connecting to Google..."
                    : "Continue with Google"}
                </span>
              </button>
            </>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: REGISTER (EMAIL & PASSWORD)                            */}
          {/* ============================================================== */}
          {mode === "REGISTER" && (
            <>
              <div className={styles.titleBlock}>
                <h1>Create Organization Account</h1>
                <p>
                  Set up your company attendance workspace. We'll send a 6-digit
                  verification code to verify your work email.
                </p>
              </div>

              <form onSubmit={handleStartRegistration} className={styles.authForm}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Administrator Full Name</label>
                  <div className={styles.inputWrapper}>
                    <UserIcon size={18} className={styles.inputIcon} />
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g. Alex Morgan or Sarah Jenkins"
                      required
                      autoComplete="name"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Work Email Address</label>
                  <div className={styles.inputWrapper}>
                    <Mail size={18} className={styles.inputIcon} />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      autoComplete="email"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      type={showRegPassword ? "text" : "password"}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      className={styles.inputField}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      className={styles.passwordToggleBtn}
                    >
                      {showRegPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Confirm Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      type={showRegPassword ? "text" : "password"}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isGoogleLoading}
                  className={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Sending code...
                    </>
                  ) : (
                    "Send Verification Code"
                  )}
                </button>
              </form>

              <div className={styles.dividerRow}>
                <span className={styles.dividerLine} />
                <span className={styles.dividerText}>OR</span>
                <span className={styles.dividerLine} />
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || isSubmitting}
                className={styles.googleBtn}
              >
                <svg className={styles.googleIcon} viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>
                  {isGoogleLoading
                    ? "Connecting to Google..."
                    : "Continue with Google"}
                </span>
              </button>
            </>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: ENTER 6-DIGIT SIGNUP OTP                               */}
          {/* ============================================================== */}
          {mode === "VERIFY_OTP" && (
            <>
              <button
                type="button"
                onClick={() => setMode("REGISTER")}
                className={styles.backHeaderBtn}
              >
                <ArrowLeft size={14} /> Back to edit credentials
              </button>

            

              <div className={styles.titleBlock}>
                <h1>Check your inbox</h1>
                <p>
                  We sent a 6-digit verification code to <strong>{regEmail}</strong>.
                  Enter the code below to activate your workspace:
                </p>
              </div>

              <form
                onSubmit={handleVerifyOtpAndCreateAccount}
                className={styles.authForm}
              >
                <div className={styles.otpWrapper}>
                  <div
                    className={`${styles.otpInputsRow} ${
                      hasOtpError ? styles.otpRowShake : ""
                    }`}
                  >
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpInputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        disabled={isSubmitting}
                        className={`${styles.otpDigitInput} ${
                          hasOtpError ? styles.otpDigitInputError : ""
                        }`}
                        autoFocus={index === 0}
                      />
                    ))}
                  </div>

                  <div className={styles.resendContainer}>
                    <span>Didn't receive code?</span>
                    {resendTimer > 0 ? (
                      <span style={{ color: "#64748B" }}>
                        Resend in {resendTimer}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={isSubmitting}
                        className={styles.resendBtn}
                      >
                        Resend Code
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || otpDigits.join("").length !== 6}
                  className={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Verifying code...
                    </>
                  ) : (
                    "Verify & Create Workspace"
                  )}
                </button>
              </form>
            </>
          )}

          {/* ============================================================== */}
          {/* VIEW 4: FORGOT PASSWORD (STEP 1: ENTER EMAIL)                   */}
          {/* ============================================================== */}
          {mode === "FORGOT_PASSWORD" && (
            <>
              <button
                type="button"
                onClick={() => setMode("LOGIN")}
                className={styles.backHeaderBtn}
              >
                <ArrowLeft size={14} /> Back to Sign In
              </button>

              <div className={styles.badgePill}>
                <KeyRound size={14} /> PASSWORD RECOVERY
              </div>

              <div className={styles.titleBlock}>
                <h1>Reset your password</h1>
                <p>
                  Enter your registered work email and we will send you a 6-digit
                  code to securely reset your password.
                </p>
              </div>

              <form
                onSubmit={handleRequestPasswordReset}
                className={styles.authForm}
              >
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Work Email Address</label>
                  <div className={styles.inputWrapper}>
                    <Mail size={18} className={styles.inputIcon} />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      autoComplete="email"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Sending reset code...
                    </>
                  ) : (
                    "Send Reset Code"
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMode("LOGIN")}
                  className={styles.secondaryBtn}
                >
                  Cancel
                </button>
              </form>
            </>
          )}

          {/* ============================================================== */}
          {/* VIEW 5: RESET PASSWORD (STEP 2: ENTER CODE + NEW PASS)         */}
          {/* ============================================================== */}
          {mode === "RESET_PASSWORD_OTP" && (
            <>
              <button
                type="button"
                onClick={() => setMode("FORGOT_PASSWORD")}
                className={styles.backHeaderBtn}
              >
                <ArrowLeft size={14} /> Change Email
              </button>

              <div className={styles.badgePill}>
                <KeyRound size={14} /> ENTER RESET CODE
              </div>

              <div className={styles.titleBlock}>
                <h1>Create new password</h1>
                <p>
                  Enter the 6-digit security code sent to{" "}
                  <strong>{resetEmail}</strong> and choose a new password.
                </p>
              </div>

              <form
                onSubmit={handleConfirmPasswordReset}
                className={styles.authForm}
              >
                <div className={styles.otpWrapper}>
                  <div
                    className={`${styles.otpInputsRow} ${
                      hasOtpError ? styles.otpRowShake : ""
                    }`}
                  >
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpInputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        disabled={isSubmitting}
                        className={`${styles.otpDigitInput} ${
                          hasOtpError ? styles.otpDigitInputError : ""
                        }`}
                        autoFocus={index === 0}
                      />
                    ))}
                  </div>

                  <div className={styles.resendContainer}>
                    <span>Didn't receive code?</span>
                    {resendTimer > 0 ? (
                      <span style={{ color: "#64748B" }}>
                        Resend in {resendTimer}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={isSubmitting}
                        className={styles.resendBtn}
                      >
                        Resend Code
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>New Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      className={styles.inputField}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className={styles.passwordToggleBtn}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Confirm New Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      className={styles.inputField}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || otpDigits.join("").length !== 6}
                  className={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Updating password...
                    </>
                  ) : (
                    "Update Password & Sign In"
                  )}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footerNote}>
          Presenti • Enterprise Workforce Presence Ecosystem
        </div>
      </div>

      {/* Right Pane: Showcase Carousel (Preserved) */}
      <div className={styles.showcasePane}>
        <div className={styles.showcaseTop} />

        {/* Sliding Carousel Track */}
        <div className={styles.carouselViewport}>
          <div
            className={styles.carouselTrack}
            style={{ transform: `translateX(-${activeSlide * 33.333333}%)` }}
          >
            {/* SLIDE 0: Real-Time Attendance Feed */}
            <div className={styles.carouselSlide}>
              <div className={styles.mockupCard}>
                <div className={styles.mockupHeader}>
                  <span className={styles.dotRed} />
                  <span className={styles.dotYellow} />
                  <span className={styles.dotGreen} />
                  <span className={styles.mockupTitle}>Live Clock-In Stream</span>
                </div>

                <div className={styles.mockupList}>
                  <div className={styles.mockupRow}>
                    <div className={styles.mockupMember}>
                      <div
                        className={styles.mockupAvatar}
                        style={{ backgroundColor: "#2563EB" }}
                      >
                        DA
                      </div>
                      <div className={styles.mockupInfo}>
                        <span className={styles.mockupName}>David Adeleke</span>
                        <span className={styles.mockupDept}>Engineering & Tech</span>
                      </div>
                    </div>
                    <span className={styles.mockupTime}>07:14 AM</span>
                  </div>

                  <div className={styles.mockupRow}>
                    <div className={styles.mockupMember}>
                      <div
                        className={styles.mockupAvatar}
                        style={{ backgroundColor: "#059669" }}
                      >
                        EP
                      </div>
                      <div className={styles.mockupInfo}>
                        <span className={styles.mockupName}>Emmanuel Peters</span>
                        <span className={styles.mockupDept}>Operations & Logistics</span>
                      </div>
                    </div>
                    <span className={styles.mockupTime}>07:22 AM</span>
                  </div>

                  <div className={styles.mockupRow}>
                    <div className={styles.mockupMember}>
                      <div
                        className={styles.mockupAvatar}
                        style={{ backgroundColor: "#D97706" }}
                      >
                        CN
                      </div>
                      <div className={styles.mockupInfo}>
                        <span className={styles.mockupName}>Chidi Nwosu</span>
                        <span className={styles.mockupDept}>Media & Marketing</span>
                      </div>
                    </div>
                    <span className={styles.mockupTime}>07:30 AM</span>
                  </div>
                </div>
              </div>

              <div>
                <h2 className={styles.slideTitle}>Real-Time Workforce Attendance</h2>
                <p className={styles.slideSubtitle}>
                  Track workforce and staff clock-ins live during operational
                  hours, replacing manual paper rosters with instant verifiable
                  timestamps.
                </p>
              </div>
            </div>

            {/* SLIDE 1: Dual Presence Verification */}
            <div className={styles.carouselSlide}>
              <div className={styles.nodesVisual}>
                <div className={styles.nodeCard}>
                  <div className={styles.nodeIconCircle}>
                    <Wifi size={24} color="#059669" />
                  </div>
                  <span className={styles.nodeLabel}>Wi-Fi Anchor</span>
                  <span className={styles.nodeSub}>Router BSSID</span>
                </div>

                <div className={styles.nodeCard}>
                  <div className={styles.nodeIconCircle}>
                    <MapPin size={24} color="#2563EB" />
                  </div>
                  <span className={styles.nodeLabel}>GPS Fallback</span>
                  <span className={styles.nodeSub}>Venue Geofence</span>
                </div>
              </div>

              <div>
                <h2 className={styles.slideTitle}>Dual-Layer Anti-Proxy Verification</h2>
                <p className={styles.slideSubtitle}>
                  Workers verify strictly on-premise using the premises Wi-Fi
                  router radio, with automated GPS perimeter matching during
                  connectivity failover.
                </p>
              </div>
            </div>

            {/* SLIDE 2: Audit Reports & CSV */}
            <div className={styles.carouselSlide}>
              <div className={styles.reportsMockup}>
                <div className={styles.reportsMockupHeader}>
                  <span>Monthly Compliance Matrix</span>
                  <FileSpreadsheet size={15} color="#2563EB" />
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr
                      style={{
                        fontSize: "0.65rem",
                        color: "#64748B",
                        borderBottom: "1px solid #E2E8F0",
                      }}
                    >
                      <th style={{ textAlign: "left", padding: "4px 0" }}>Member</th>
                      <th style={{ padding: "4px" }}>Mon 1</th>
                      <th style={{ padding: "4px" }}>Mon 8</th>
                      <th style={{ padding: "4px" }}>Rate</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontSize: "0.7rem" }}>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: 600 }}>David A.</td>
                      <td
                        style={{
                          textAlign: "center",
                          color: "#059669",
                          fontWeight: 600,
                        }}
                      >
                        07:14
                      </td>
                      <td
                        style={{
                          textAlign: "center",
                          color: "#059669",
                          fontWeight: 600,
                        }}
                      >
                        07:18
                      </td>
                      <td
                        style={{
                          textAlign: "center",
                          fontWeight: 700,
                          color: "#2563EB",
                        }}
                      >
                        100%
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: 600 }}>Emmanuel P.</td>
                      <td
                        style={{
                          textAlign: "center",
                          color: "#059669",
                          fontWeight: 600,
                        }}
                      >
                        07:22
                      </td>
                      <td
                        style={{
                          textAlign: "center",
                          color: "#059669",
                          fontWeight: 600,
                        }}
                      >
                        07:20
                      </td>
                      <td
                        style={{
                          textAlign: "center",
                          fontWeight: 700,
                          color: "#2563EB",
                        }}
                      >
                        100%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div>
                <h2 className={styles.slideTitle}>Audit-Ready Leadership Reporting</h2>
                <p className={styles.slideSubtitle}>
                  Generate clean monthly compliance matrices for team leads and HR
                  executives, with instant CSV download and printable Landscape A4
                  layouts.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Pagination Dots */}
        <div className={styles.carouselPagination}>
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveSlide(idx)}
              className={`${styles.pageDot} ${
                activeSlide === idx ? styles.pageDotActive : ""
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
export default AuthPage;
