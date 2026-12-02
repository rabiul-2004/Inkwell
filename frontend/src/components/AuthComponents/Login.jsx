import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../../Context/ChatProvider";
import ForgotPassword from "./ForgotPassword";
import Input from "../ui/Input";
import Button from "../ui/Button";
import api from "../../api/instances";

const Login = () => {
  const navigate = useNavigate();
  const { authStatus, loginUser } = ChatState();

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  useEffect(() => {
    if (authStatus === "authenticated") navigate("/chats", { replace: true });
  }, [authStatus, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!loginData.email.trim() || !loginData.password) {
      toast.error("All fields are required");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/login", {
        email: loginData.email.trim(),
        password: loginData.password,
      });

      loginUser(data.user, data.accessToken);
      toast.success("Welcome back!");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not sign in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="login-email" className="block text-sm font-medium text-slate-300">
          Email
        </label>
        <Input
          id="login-email"
          type="email"
          name="email"
          value={loginData.email}
          onChange={handleChange}
          autoComplete="email"
          required
          placeholder="Enter your email"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="login-password" className="block text-sm font-medium text-slate-300">
          Password
        </label>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            name="password"
            value={loginData.password}
            onChange={handleChange}
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            className="pr-12"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-200"
          >
            {showPassword ? <FaEyeSlash /> : <FaEye />}
          </button>
        </div>
      </div>

      <Button type="submit" disabled={loading} loading={loading} className="w-full py-3 text-lg">
        Login
      </Button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowForgotPassword(true)}
          className="text-sm text-primary transition-colors hover:text-primary-light"
        >
          Forgot Password?
        </button>
      </div>

      <ForgotPassword
        isOpen={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </form>
  );
};

export default Login;
