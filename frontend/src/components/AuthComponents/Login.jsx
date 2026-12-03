import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../../Context/ChatProvider";
import ForgotPassword from "./ForgotPassword";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { authApi } from "../../features/auth/api";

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
    setLoginData((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!loginData.email.trim() || !loginData.password) {
      toast.error("Enter your email and password");
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.login({
        email: loginData.email.trim(),
        password: loginData.password,
      });

      loginUser(data.user, data.accessToken);
      toast.success("Welcome back");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not sign in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="text-sm font-medium text-slate-300">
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
            placeholder="you@example.com"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="login-password" className="text-sm font-medium text-slate-300">
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="text-xs font-medium text-primary transition-colors hover:text-primary-light"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={loginData.password}
              onChange={handleChange}
              autoComplete="current-password"
              required
              placeholder="Your password"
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

        <Button type="submit" disabled={loading} loading={loading} className="mt-2 w-full py-3">
          Sign in
        </Button>

        <p className="pt-1 text-center text-xs leading-relaxed text-slate-500">
          Sessions use a short-lived access token and a rotating refresh cookie.
        </p>
      </form>

      <ForgotPassword isOpen={showForgotPassword} onClose={() => setShowForgotPassword(false)} />
    </>
  );
};

export default Login;
