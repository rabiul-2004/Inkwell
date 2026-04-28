import { useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";

const CLOUD_NAME = "rabiulsarkar";
const UPLOAD_PRESET = "chat-app";

const Signup = () => {
  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [pic, setPic] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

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
      toast.error("Image upload failed");
      console.error("Cloudinary Upload Error:", err);
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      let profilePicUrl;

      if (pic) {
        profilePicUrl = await uploadToCloudinary(pic);
        if (!profilePicUrl) throw new Error("Profile picture upload failed");
      } else {
        const proceed = window.confirm(
          "No profile picture selected. Continue anyway?"
        );
        if (!proceed) return;
      }

      const response = await fetch("http://localhost:3000/api/user/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...signupData, pic: profilePicUrl }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success("Signup successful!");
      } else {
        toast.error(result.message || "Signup failed");
      }

      setSignupData({ name: "", email: "", password: "" });
      setPic(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Signup Error:", err);
      toast.error("An error occurred during signup");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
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
        {saving ? "Submitting..." : "Sign Up"}
      </button>
    </form>
  );
};

export default Signup;
