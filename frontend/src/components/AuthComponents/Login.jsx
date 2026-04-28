import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../../Context/ChatProvider";
import ForgotPassword from "./ForgotPassword";

const Login = () => {
  const navigate = useNavigate();
  const { user, setUser } = ChatState();

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  useEffect(() => {
    if (user) navigate("/chats");
  }, [user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!loginData.email || !loginData.password) {
      return toast.error("All fields are required");
    }

    setLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/user/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(loginData),
        }
      );

      const result = await response.json();

      if (response.ok && result.success) {
        toast.success("Login successful!");

        const saveUser = {
          _id: result._id,
          name: result.name,
          email: result.email,
          pic: result.pic,
          token: result.token,
        };

        localStorage.setItem("userInfo", JSON.stringify(saveUser));
        setUser(saveUser);

        navigate("/chats");
      } else {
        toast.error(result.message || "Login failed");
      }
    } catch (error) {
      console.error(error);
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2">
        <label className="block text-sm font-medium text-slate-300">Email</label>
        <input
          type="email"
          name="email"
          value={loginData.email}
          onChange={handleChange}
          required
          className="input-field"
          placeholder="Enter your email"
        />
      </div>

      <div className="flex flex-col gap-2 relative">
        <label className="block text-sm font-medium text-slate-300">
          Password
        </label>
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          value={loginData.password}
          onChange={handleChange}
          required
          className="input-field pr-12"
          placeholder="Enter your password"
        />
        <span
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-9 cursor-pointer text-slate-400 hover:text-slate-300 transition-colors"
        >
          {showPassword ? <FaEyeSlash /> : <FaEye />}
        </span>
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={loading}
        className="btn-primary w-full py-3 text-lg"
      >
        {loading ? "Logging in..." : "Login"}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowForgotPassword(true)}
          className="text-sm text-primary hover:text-primary-light transition-colors"
        >
          Forgot Password?
        </button>
      </div>

      <ForgotPassword
        isOpen={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </div>
  );
};

export default Login;
