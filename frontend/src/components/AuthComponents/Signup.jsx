import { useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";

const Signup = () => {
  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [pic, setPic] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState("form");
  const [otp, setOtp] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const fileInputRef = useRef(null);
  const otpInputRefs = useRef([]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSignupData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image file");
      return;
    }

    setPic(file);
  };

  const uploadToCloudinary = async (file) => {
    const CLOUD_NAME = "rabiulsarkar";
    const UPLOAD_PRESET = "chat-app";
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);

    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await res.json();
      if (!res.ok || !data.secure_url) throw new Error("Upload failed");
      return data.secure_url;
    } catch (err) {
      console.error("Cloudinary Upload Error:", err);
      return null;
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      let profilePicUrl;

      if (pic) {
        profilePicUrl = await uploadToCloudinary(pic);
        if (!profilePicUrl) throw new Error("Profile picture upload failed");
      }

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...signupData, pic: profilePicUrl }),
        }
      );

      const result = await response.json();
      if (result.success) {
        setPendingEmail(signupData.email);
        setStep("otp");
        toast.success("Verification code sent to your email!");
      } else {
        toast.error(result.message || "Signup failed");
      }
    } catch (err) {
      console.error("Signup Error:", err);
      toast.error("An error occurred during signup");
    } finally {
      setSaving(false);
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

  const handleVerify = async () => {
    if (otp.length !== 6) {
      toast.error("Please enter all 6 digits");
      return;
    }

    setVerifying(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: pendingEmail, otp }),
        }
      );

      const result = await response.json();
      if (result.success) {
        toast.success("Email verified! Account created successfully!");
        const saveUser = {
          _id: result._id,
          name: result.name,
          email: result.email,
          pic: result.pic,
          token: result.token,
        };
        localStorage.setItem("userInfo", JSON.stringify(saveUser));
        window.location.href = "/chats";
      } else {
        toast.error(result.message || "Verification failed");
      }
    } catch (err) {
      console.error("Verify Error:", err);
      toast.error("An error occurred during verification");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...signupData, pic: pic ? await uploadToCloudinary(pic) : "", resend: true }),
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
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📧</span>
          </div>
          <h3 className="text-xl font-semibold text-slate-100">Check your email</h3>
          <p className="text-slate-400 text-sm mt-1">
            Enter the 6-digit code sent to <br />
            <span className="text-primary font-medium">{pendingEmail}</span>
          </p>
        </div>

        <div
          className="flex justify-center gap-2"
          onPaste={handleOtpPaste}
        >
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
          onClick={handleVerify}
          disabled={verifying || otp.length !== 6}
          className="btn-primary w-full py-3 text-lg"
        >
          {verifying ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Verifying...
            </span>
          ) : (
            "Verify & Create Account"
          )}
        </button>

        <div className="flex items-center justify-between text-sm">
          <button
            onClick={handleBack}
            className="text-slate-400 hover:text-slate-300 transition-colors"
          >
            ← Back to form
          </button>
          <button
            onClick={handleResendOtp}
            disabled={saving}
            className="text-primary hover:text-primary-light transition-colors disabled:opacity-50"
          >
            {saving ? "Sending..." : "Resend code"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-slate-300">Name</label>
        <input
          type="text"
          name="name"
          value={signupData.name}
          onChange={handleChange}
          required
          className="input-field"
          placeholder="Enter your name"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-slate-300">Email</label>
        <input
          type="email"
          name="email"
          value={signupData.email}
          onChange={handleChange}
          required
          className="input-field"
          placeholder="Enter your email"
        />
      </div>

      <div className="flex flex-col gap-2 relative">
        <label className="text-sm font-medium text-slate-300">Password</label>
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          value={signupData.password}
          onChange={handleChange}
          required
          minLength={8}
          className="input-field pr-12"
          placeholder="Enter your password"
        />
        <span
          className="absolute right-3 top-9 text-slate-400 cursor-pointer hover:text-slate-300 transition-colors"
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? <FaEyeSlash /> : <FaEye />}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-slate-300">
          Profile Picture
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          ref={fileInputRef}
          className="w-full text-sm border border-slate-600 rounded-lg p-3 cursor-pointer bg-slate-700/50 hover:bg-slate-700 transition-colors file:mr-4 file:py-1 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-primary file:text-white hover:file:bg-primary-hover"
        />
      </div>

      <p className="text-xs text-slate-500">
        By signing up, you agree to receive a verification email.
      </p>

      <button
        type="submit"
        disabled={saving}
        className={`w-full py-3 text-white rounded-lg transition-all duration-200 flex items-center justify-center gap-2 text-lg font-medium ${
          saving
            ? "bg-slate-600 cursor-not-allowed opacity-70"
            : "btn-primary hover:shadow-lg hover:shadow-primary/25"
        }`}
      >
        {saving && (
          <svg
            className="animate-spin h-5 w-5 text-white"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        )}
        {saving ? "Sending Code..." : "Continue"}
      </button>
    </form>
  );
};

export default Signup;