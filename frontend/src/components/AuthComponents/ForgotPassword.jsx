import { useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash, FaTimes } from "react-icons/fa";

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

  if (!isOpen) return null;

  const handleClose = () => {
    onClose();
    setStep("email");
    setEmail("");
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setPendingEmail("");
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setSending(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }
      );

      const result = await response.json();
      if (result.success) {
        setPendingEmail(email);
        setStep("otp");
        toast.success("Verification code sent to your email!");
      } else {
        toast.error(result.message || "Failed to send code");
      }
    } catch (err) {
      toast.error("Failed to send code");
    } finally {
      setSending(false);
    }
  };

  const handleResendOtp = async () => {
    setSending(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/forgot-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: pendingEmail, resend: true }),
        }
      );

      const result = await response.json();
      if (result.success) {
        toast.success("New verification code sent!");
        setOtp("");
      } else {
        toast.error(result.message || "Failed to resend code");
      }
    } catch (err) {
      toast.error("Failed to resend code");
    } finally {
      setSending(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = otp.split("");
    newOtp[index] = value;
    setOtp(newOtp.join(""));

    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").slice(0, 6);
    if (!/^\d+$/.test(pastedData)) return;

    setOtp(pastedData);
    const lastIndex = Math.min(pastedData.length - 1, 5);
    otpInputRefs.current[lastIndex]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter all 6 digits");
      return;
    }
    setVerifying(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/verify-reset-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: pendingEmail, otp }),
        }
      );

      const result = await response.json();
      if (result.success) {
        setStep("reset");
        toast.success("OTP verified!");
      } else {
        toast.error(result.message || "Verification failed");
      }
    } catch (err) {
      toast.error("Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();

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
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: pendingEmail, otp, newPassword }),
        }
      );

      const result = await response.json();
      if (result.success) {
        toast.success("Password reset successfully!");
        setTimeout(() => {
          handleClose();
        }, 1500);
      } else {
        toast.error(result.message || "Failed to reset password");
      }
    } catch (err) {
      toast.error("Failed to reset password");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-bold text-xl text-slate-100">Reset Password</h2>
          <button onClick={handleClose} className="text-slate-400 hover:text-slate-200">
            <FaTimes />
          </button>
        </div>

        {step === "email" && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <p className="text-slate-400 text-sm">
              Enter your email address and we'll send you a verification code.
            </p>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input-field"
                placeholder="Enter your email"
              />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full py-3">
              {sending ? "Sending..." : "Send Verification Code"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🔐</span>
              </div>
              <h3 className="text-xl font-semibold text-slate-100">Enter OTP</h3>
              <p className="text-slate-400 text-sm mt-1">
                Code sent to <span className="text-primary">{pendingEmail}</span>
              </p>
            </div>

            <div className="flex justify-center gap-2" onPaste={handleOtpPaste}>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <input
                  key={index}
                  ref={(el) => (otpInputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={otp[index] || ""}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className="w-12 h-14 text-center text-xl font-bold bg-slate-700 border border-slate-600 rounded-xl text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                />
              ))}
            </div>

            <button
              onClick={handleVerifyOtp}
              disabled={verifying || otp.length !== 6}
              className="btn-primary w-full py-3"
            >
              {verifying ? "Verifying..." : "Verify OTP"}
            </button>

            <div className="flex items-center justify-between text-sm">
              <button onClick={() => setStep("email")} className="text-slate-400 hover:text-slate-300">
                ← Change email
              </button>
              <button onClick={handleResendOtp} disabled={sending} className="text-primary hover:text-primary-light disabled:opacity-50">
                {sending ? "Sending..." : "Resend code"}
              </button>
            </div>
          </div>
        )}

        {step === "reset" && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-slate-400 text-sm text-center mb-4">
              Enter your new password below.
            </p>

            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-medium text-slate-300">New Password</label>
              <input
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="input-field pr-12"
                placeholder="Enter new password"
              />
              <span
                className="absolute right-3 top-9 text-slate-400 cursor-pointer hover:text-slate-300"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </span>
            </div>

            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-medium text-slate-300">Confirm Password</label>
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="input-field pr-12"
                placeholder="Confirm new password"
              />
              <span
                className="absolute right-3 top-9 text-slate-400 cursor-pointer hover:text-slate-300"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
              </span>
            </div>

            <button type="submit" disabled={resetting} className="btn-primary w-full py-3">
              {resetting ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;