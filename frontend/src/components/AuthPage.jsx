import { useState } from "react";
import Login from "./AuthComponents/Login";
import Signup from "./AuthComponents/Signup";

const AuthPage = () => {
  const [activeTab, setActiveTab] = useState("login");

  return (
    <div className="flex items-center justify-center min-h-screen bg-linear-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700 rounded-3xl shadow-2xl w-[420px] p-8">
        <div className="flex mb-8 border-b border-slate-700">
          <button
            className={`flex-1 py-3 text-center font-semibold cursor-pointer transition-all duration-200 ${
              activeTab === "login"
                ? "border-b-2 border-primary text-primary"
                : "text-slate-400 hover:text-slate-300"
            }`}
            onClick={() => setActiveTab("login")}
          >
            Login
          </button>
          <button
            className={`flex-1 py-3 text-center font-semibold cursor-pointer transition-all duration-200 ${
              activeTab === "signup"
                ? "border-b-2 border-primary text-primary"
                : "text-slate-400 hover:text-slate-300"
            }`}
            onClick={() => setActiveTab("signup")}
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
