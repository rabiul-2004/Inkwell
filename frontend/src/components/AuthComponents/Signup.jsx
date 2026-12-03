import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { FaArrowLeft, FaCamera, FaEnvelopeOpenText, FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { authApi } from "../../features/auth/api";
import { userApi } from "../../features/users/api";
import { ChatState } from "../../Context/ChatProvider";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const Signup = () => {
  const navigate = useNavigate();
  const { loginUser } = ChatState();

  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [pic, setPic] = useState(null);
  const [picUrl, setPicUrl] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState("form");
  const [otp, setOtp] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const fileInputRef = useRef(null);
  const otpInputRefs = useRef([]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSignupData((previous) => ({ ...previous, [name]: value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error("Choose a JPEG, PNG, WebP, or GIF image");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error("Images must be smaller than 2 MB");
      return;
    }

    setPic(file);
    setPicUrl("");
  };

  /**
   * Uploads through our API. The browser never sees a Cloudinary secret or a
   * reusable unsigned preset.
   */
  const uploadAvatar = async (file) => userApi.uploadAvatar(file);

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      let avatarUrl = picUrl;
      if (pic && !avatarUrl) {
        avatarUrl = await uploadAvatar(pic);
        setPicUrl(avatarUrl);
      }

      const data = await authApi.signup({
        name: signupData.name.trim(),
        email: signupData.email.trim(),
        password: signupData.password,
        pic: avatarUrl || "",
      });

      setPendingEmail(data.email || signupData.email.trim());
      setStep("otp");
      toast.success("Verification code sent");
      // With email disabled locally the API returns the code for testing.
      if (data.devOtp) {
        toast.info(`Development code: ${data.devOtp}`, { autoClose: 15000 });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not create your account");
    } finally {
      setSaving(false);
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

  const handleVerify = async (event) => {
    event?.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter all 6 digits");
      return;
    }

    setVerifying(true);
    try {
      const data = await authApi.verifySignup({ email: pendingEmail, otp });

      loginUser(data.user, data.accessToken);
      toast.success("Email verified — welcome to Inkwell");
      navigate("/chats", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setSaving(true);
    try {
      let avatarUrl = picUrl;
      if (pic && !avatarUrl) {
        avatarUrl = await uploadAvatar(pic);
        setPicUrl(avatarUrl);
      }

      const data = await authApi.signup({
        name: signupData.name.trim(),
        email: signupData.email.trim(),
        password: signupData.password,
        pic: avatarUrl || "",
        resend: true,
      });

      toast.success("New verification code sent");
      setOtp("");
      if (data.devOtp) {
        toast.info(`Development code: ${data.devOtp}`, { autoClose: 15000 });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not resend the code");
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    setStep("form");
    setOtp("");
    setPendingEmail("");
  };

  if (step === "otp") {
    return (
      <form onSubmit={handleVerify} className="space-y-6">
        <div className="text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-900/40 text-2xl text-primary">
            <FaEnvelopeOpenText aria-hidden="true" />
          </span>
          <h3 className="font-display text-2xl font-semibold text-slate-100">Check your inbox</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            We sent a six-digit code to
            <br />
            <span className="font-medium text-primary">{pendingEmail}</span>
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
          Verify and create account
        </Button>

        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-slate-200"
          >
            <FaArrowLeft aria-hidden="true" className="text-xs" />
            Back
          </button>
          <button
            type="button"
            onClick={handleResendOtp}
            disabled={saving}
            className="font-medium text-primary transition-colors hover:text-primary-light disabled:opacity-50"
          >
            {saving ? "Sending…" : "Resend code"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="signup-name" className="text-sm font-medium text-slate-300">
          Name
        </label>
        <Input
          id="signup-name"
          type="text"
          name="name"
          value={signupData.name}
          onChange={handleChange}
          autoComplete="name"
          required
          maxLength={60}
          placeholder="What should we call you?"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="signup-email" className="text-sm font-medium text-slate-300">
          Email
        </label>
        <Input
          id="signup-email"
          type="email"
          name="email"
          value={signupData.email}
          onChange={handleChange}
          autoComplete="email"
          required
          placeholder="you@example.com"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="signup-password" className="text-sm font-medium text-slate-300">
          Password
        </label>
        <div className="relative">
          <Input
            id="signup-password"
            type={showPassword ? "text" : "password"}
            name="password"
            value={signupData.password}
            onChange={handleChange}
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
        <span className="text-sm font-medium text-slate-300">
          Profile picture <span className="font-normal text-slate-500">(optional)</span>
        </span>
        <input
          id="signup-avatar"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleImageChange}
          ref={fileInputRef}
          className="sr-only"
          aria-label="Choose a profile picture"
        />
        <label
          htmlFor="signup-avatar"
          className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-600 bg-slate-900/30 p-3 transition-colors hover:border-accent hover:bg-slate-900/50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <FaCamera aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-slate-200">
              {pic ? pic.name : "Add a photo"}
            </span>
            <span className="block text-xs text-slate-500">PNG, JPG or WebP · up to 2 MB</span>
          </span>
        </label>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        We&apos;ll email a six-digit code to confirm the address before your first conversation.
      </p>

      <Button type="submit" disabled={saving} loading={saving} className="w-full py-3">
        Continue
      </Button>
    </form>
  );
};

export default Signup;
