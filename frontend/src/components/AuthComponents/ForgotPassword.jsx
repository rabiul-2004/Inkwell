import { useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import Modal from "../ui/Modal";
import Input from "../ui/Input";
import Button from "../ui/Button";
import api from "../../api/instances";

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
      const { data } = await api.post("/api/user/forgot-password", { email });

      if (data.success) {
        setPendingEmail(email);
        setStep("otp");
        toast.success("Verification code sent to your email!");
      } else {
        toast.error(data.message || "Failed to send code");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send code");
    } finally {
      setSending(false);
    }
  };

  const handleResendOtp = async () => {
    setSending(true);
    try {
      const { data } = await api.post("/api/user/forgot-password", {
        email: pendingEmail,
        resend: true,
      });

      if (data.success) {
        toast.success("New verification code sent!");
        setOtp("");
      } else {
        toast.error(data.message || "Failed to resend code");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to resend code");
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
      const { data } = await api.post("/api/user/verify-reset-otp", {
        email: pendingEmail,
        otp,
      });

      if (data.success) {
        setStep("reset");
        toast.success("OTP verified!");
      } else {
        toast.error(data.message || "Verification failed");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Verification failed");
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
      const { data } = await api.post("/api/user/reset-password", {
        email: pendingEmail,
        otp,
        newPassword,
      });

      if (data.success) {
        toast.success("Password reset successfully!");
        setTimeout(() => {
          handleClose();
        }, 1500);
      } else {
        toast.error(data.message || "Failed to reset password");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to reset password");
    } finally {
      setResetting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Reset Password">
      {step === "email" && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <p className="text-slate-400 text-sm">
            Enter your email address and we'll send you a verification code.
          </p>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-300">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email"
            />
          </div>
          <Button type="submit" disabled={sending} loading={sending} className="w-full py-3">
            Send Verification Code
          </Button>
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

            <Button
              onClick={handleVerifyOtp}
              disabled={verifying || otp.length !== 6}
              loading={verifying}
              className="w-full py-3"
            >
              Verify OTP
            </Button>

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
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Enter new password"
                  className="pr-12"
                />
                <span
                  className="absolute right-3 top-2.5 text-slate-400 cursor-pointer hover:text-slate-300"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-medium text-slate-300">Confirm Password</label>
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Confirm new password"
                  className="pr-12"
                />
                <span
                  className="absolute right-3 top-2.5 text-slate-400 cursor-pointer hover:text-slate-300"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                </span>
              </div>
            </div>

            <Button type="submit" disabled={resetting} loading={resetting} className="w-full py-3">
              Reset Password
            </Button>
          </form>
        )}
      </Modal>
  );
};

export default ForgotPassword;