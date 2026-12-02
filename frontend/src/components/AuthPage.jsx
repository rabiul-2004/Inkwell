import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Login from "./AuthComponents/Login";
import Signup from "./AuthComponents/Signup";
import { ChatState } from "../Context/ChatProvider";

const AuthPage = () => {
  const [activeTab, setActiveTab] = useState("login");
  const { authStatus } = ChatState();
  const navigate = useNavigate();

  useEffect(() => {
    if (authStatus === "authenticated") navigate("/chats", { replace: true });
  }, [authStatus, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-slate-900 via-slate-800 to-slate-900 px-4">
      <div className="w-full max-w-[420px] rounded-3xl border border-slate-700 bg-slate-800/50 p-8 shadow-2xl backdrop-blur-xl">
        <div
          className="mb-8 flex border-b border-slate-700"
          role="tablist"
          aria-label="Authentication"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "login"}
            onClick={() => setActiveTab("login")}
            className={`flex-1 cursor-pointer py-3 text-center font-semibold transition-all duration-200 ${
              activeTab === "login"
                ? "border-b-2 border-primary text-primary"
                : "text-slate-400 hover:text-slate-300"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "signup"}
            onClick={() => setActiveTab("signup")}
            className={`flex-1 cursor-pointer py-3 text-center font-semibold transition-all duration-200 ${
              activeTab === "signup"
                ? "border-b-2 border-primary text-primary"
                : "text-slate-400 hover:text-slate-300"
            }`}
          >
            Signup
          </button>
        </div>

        {activeTab === "login" ? <Login /> : <Signup />}
      </div>
    </div>
  );
};

export default AuthPage;
