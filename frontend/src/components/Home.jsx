import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";

const Home = () => {
  const navigate = useNavigate();
  const { user } = ChatState();

  useEffect(() => {
    if (user !== undefined) {
      user ? navigate("/chats") : navigate("/login");
    }
  }, [user, navigate]);

  if (user === undefined) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Welcome</h1>
        <p className="text-slate-400">Redirecting...</p>
      </div>
    </div>
  );
};

export default Home;
