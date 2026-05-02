import { useState, useEffect } from "react";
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
      const { data } = await api.post("/api/user/login", loginData);

      if (data.success) {
        toast.success("Login successful!");

        const saveUser = {
          _id: data._id,
          name: data.name,
          email: data.email,
          pic: data.pic,
          token: data.token,
        };

        localStorage.setItem("userInfo", JSON.stringify(saveUser));
        setUser(saveUser);

        navigate("/chats");
      } else {
        toast.error(data.message || "Login failed");
      }
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2">
        <label className="block text-sm font-medium text-slate-300">Email</label>
        <Input
          type="email"
          name="email"
          value={loginData.email}
          onChange={handleChange}
          required
          placeholder="Enter your email"
        />
      </div>

      <div className="flex flex-col gap-2 relative">
        <label className="block text-sm font-medium text-slate-300">
          Password
        </label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            name="password"
            value={loginData.password}
            onChange={handleChange}
            required
            placeholder="Enter your password"
            className="pr-12"
          />
          <span
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-2.5 cursor-pointer text-slate-400 hover:text-slate-300 transition-colors"
          >
            {showPassword ? <FaEyeSlash /> : <FaEye />}
          </span>
        </div>
      </div>

      <Button
        onClick={handleSubmit}
        disabled={loading}
        loading={loading}
        className="w-full py-3 text-lg"
      >
        Login
      </Button>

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
