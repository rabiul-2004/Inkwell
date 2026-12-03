import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { FaArrowLeft, FaEnvelopeOpenText, FaEye, FaEyeSlash, FaKey } from "react-icons/fa";
import Modal from "../ui/Modal";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { authApi } from "../../features/auth/api";

const ForgotPassword = ({ isOpen, onClose }) => {
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resetting, setResetting] = useState(false);
  const otpInputRefs = useRef([]);

  const handleClose = () => {
    onClose();
    setStep("email");
    setEmail("");
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setPendingEmail("");
  };

  const showDevOtp = (data) => {
    if (data?.devOtp) {
      toast.info(`Development code: ${data.devOtp}`, { autoClose: 15000 });
    }
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();
    setSending(true);

    try {
      const data = await authApi.forgotPassword({ email: email.trim() });
      setPendingEmail(email.trim());
      setStep("otp");
      toast.success("If that account exists, a code is on its way");
      showDevOtp(data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send the code");
    } finally {
      setSending(false);
    }
  };

  const handleResendOtp = async () => {
    setSending(true);
    try {
      const data = await authApi.forgotPassword({ email: pendingEmail, resend: true });
      toast.success("New verification code sent");
      setOtp("");
      showDevOtp(data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not resend the code");
    } finally {
      setSending(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = otp.split("");
    next[index] = digit;
    setOtp(next.join("").slice(0, 6));

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    setOtp(pasted);
    otpInputRefs.current[Math.min(pasted.length - 1, 5)]?.focus();
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter all 6 digits");
      return;
    }
    setVerifying(true);

    try {
      await authApi.verifyResetCode({ email: pendingEmail, otp });
      setStep("reset");
      toast.success("Code verified");
    } catch (error) {
      toast.error(error.response?.data?.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setResetting(true);
    try {
      await authApi.resetPassword({ email: pendingEmail, otp, newPassword });
      toast.success("Password reset — sign in with your new password");
      setTimeout(handleClose, 1200);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not reset the password");
    } finally {
      setResetting(false);
    }
  };

  const stepTitles = {
    email: "Reset your password",
    otp: "Enter your code",
    reset: "Choose a new password",
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={stepTitles[step]}>
      <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
        Step {step === "email" ? 1 : step === "otp" ? 2 : 3} of 3
      </p>

      {step === "email" && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-400">
            Enter the email on your account and we&apos;ll send a six-digit verification code.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-email" className="text-sm font-medium text-slate-300">
              Email
            </label>
            <Input
              id="reset-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </div>
          <Button type="submit" disabled={sending} loading={sending} className="w-full py-3">
            Send verification code
          </Button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} className="space-y-6">
          <div className="text-center">
            <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-900/40 text-2xl text-primary">
              <FaEnvelopeOpenText aria-hidden="true" />
            </span>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Code sent to <span className="font-medium text-primary">{pendingEmail}</span>
            </p>
          </div>

          <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={handleOtpPaste}>
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <input
                key={index}
                ref={(element) => {
                  otpInputRefs.current[index] = element;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={1}
                aria-label={`Digit ${index + 1}`}
                value={otp[index] || ""}
                onChange={(event) => handleOtpChange(index, event.target.value)}
                onKeyDown={(event) => handleOtpKeyDown(index, event)}
                className="h-14 w-11 rounded-xl border border-slate-700 bg-slate-900/50 text-center text-xl font-bold text-slate-100 transition-all focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 sm:w-12"
              />
            ))}
          </div>

          <Button
            type="submit"
            disabled={verifying || otp.length !== 6}
            loading={verifying}
            className="w-full py-3"
          >
            Verify code
          </Button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => setStep("email")}
              className="inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-slate-200"
            >
              <FaArrowLeft aria-hidden="true" className="text-xs" />
              Change email
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={sending}
              className="font-medium text-primary transition-colors hover:text-primary-light disabled:opacity-50"
            >
              {sending ? "Sending…" : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div className="mb-1 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/40 p-3 text-sm text-slate-400">
            <FaKey className="shrink-0 text-primary" aria-hidden="true" />
            Resetting the password signs out other sessions.
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-new-password" className="text-sm font-medium text-slate-300">
              New password
            </label>
            <div className="relative">
              <Input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                placeholder="At least 8 characters"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-200"
              >
                {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-confirm-password" className="text-sm font-medium text-slate-300">
              Confirm password
            </label>
            <div className="relative">
              <Input
                id="reset-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                placeholder="Repeat the new password"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((previous) => !previous)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-200"
              >
                {showConfirmPassword ? (
                  <FaEyeSlash aria-hidden="true" />
                ) : (
                  <FaEye aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={resetting} loading={resetting} className="w-full py-3">
            Reset password
          </Button>
        </form>
      )}
    </Modal>
  );
};

export default ForgotPassword;
