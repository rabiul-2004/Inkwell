import { useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import Input from "../ui/Input";
import Button from "../ui/Button";
import api from "../../api/instances";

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
    const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "rabiulsarkar";
    const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "chat-app";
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

      const { data } = await api.post("/api/user/signup", {
        ...signupData,
        pic: profilePicUrl,
      });

      if (data.success) {
        setPendingEmail(signupData.email);
        setStep("otp");
        toast.success("Verification code sent to your email!");
      } else {
        toast.error(data.message || "Signup failed");
      }
    } catch (err) {
      console.error("Signup Error:", err);
      toast.error(err.response?.data?.message || "An error occurred during signup");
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
      const { data } = await api.post("/api/user/verify-otp", {
        email: pendingEmail,
        otp,
      });

      if (data.success) {
        toast.success("Email verified! Account created successfully!");
        const saveUser = {
          _id: data._id,
          name: data.name,
          email: data.email,
          pic: data.pic,
          token: data.token,
        };
        localStorage.setItem("userInfo", JSON.stringify(saveUser));
        window.location.href = "/chats";
      } else {
        toast.error(data.message || "Verification failed");
      }
    } catch (err) {
      console.error("Verify Error:", err);
      toast.error(err.response?.data?.message || "An error occurred during verification");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setSaving(true);
    try {
      const { data } = await api.post("/api/user/signup", {
        ...signupData,
        pic: pic ? await uploadToCloudinary(pic) : "",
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

        <Button
          onClick={handleVerify}
          disabled={verifying || otp.length !== 6}
          loading={verifying}
          className="w-full py-3 text-lg"
        >
          Verify & Create Account
        </Button>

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
        <Input
          type="text"
          name="name"
          value={signupData.name}
          onChange={handleChange}
          required
          placeholder="Enter your name"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-slate-300">Email</label>
        <Input
          type="email"
          name="email"
          value={signupData.email}
          onChange={handleChange}
          required
          placeholder="Enter your email"
        />
      </div>

      <div className="flex flex-col gap-2 relative">
        <label className="text-sm font-medium text-slate-300">Password</label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            name="password"
            value={signupData.password}
            onChange={handleChange}
            required
            minLength={8}
            placeholder="Enter your password"
            className="pr-12"
          />
          <span
            className="absolute right-3 top-2.5 text-slate-400 cursor-pointer hover:text-slate-300 transition-colors"
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <FaEyeSlash /> : <FaEye />}
          </span>
        </div>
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

      <Button
        type="submit"
        disabled={saving}
        loading={saving}
        className="w-full py-3 text-lg"
      >
        Continue
      </Button>
    </form>
  );
};

export default Signup;