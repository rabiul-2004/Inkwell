import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";

const Home = () => {
  const navigate = useNavigate();
  const { authStatus } = ChatState();

  useEffect(() => {
    if (authStatus === "authenticated") navigate("/chats", { replace: true });
    if (authStatus === "guest") navigate("/login", { replace: true });
  }, [authStatus, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900">
      <div className="text-center">
        <h1 className="mb-2 text-4xl font-bold text-slate-100">Welcome</h1>
        <p className="text-slate-400">
          {authStatus === "loading" ? "Restoring your session..." : "Redirecting..."}
        </p>
      </div>
    </div>
  );
};

export default Home;
