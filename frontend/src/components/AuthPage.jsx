import { useState } from "react";
import Login from "./AuthComponents/Login";
import Signup from "./AuthComponents/Signup";

const AuthPage = () => {
  const [activeTab, setActiveTab] = useState("login");

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white rounded-2xl shadow-lg w-[400px] p-6">
        <div className="flex mb-6 border-b">
          <button
            className={`flex-1 py-2 text-center font-semibold cursor-pointer ${
              activeTab === "login"
                ? "border-b-4 border-blue-500 text-blue-600"
                : "text-gray-500"
            }`}
            onClick={() => setActiveTab("login")}
          >
            Login
          </button>
          <button
            className={`flex-1 py-2 text-center font-semibold cursor-pointer ${
              activeTab === "signup"
                ? "border-b-4 border-blue-500 text-blue-600"
                : "text-gray-500"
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
