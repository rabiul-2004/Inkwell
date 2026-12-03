import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";
import Brand from "./ui/Brand";

/** Small branded holding screen while the refresh cookie is checked. */
const Home = () => {
  const navigate = useNavigate();
  const { authStatus } = ChatState();

  useEffect(() => {
    if (authStatus === "authenticated") navigate("/chats", { replace: true });
    if (authStatus === "guest") navigate("/login", { replace: true });
  }, [authStatus, navigate]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-6">
      <div className="animate-fade flex flex-col items-center text-center">
        <Brand />
        <div className="mt-8 flex items-center gap-2" aria-hidden="true">
          <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:120ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:240ms]" />
        </div>
        <p className="mt-4 text-sm text-slate-400" role="status">
          {authStatus === "loading" ? "Restoring your session…" : "Taking you inside…"}
        </p>
      </div>
    </div>
  );
};

export default Home;
