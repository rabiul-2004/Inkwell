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

  if (user === undefined) return <div>Loading...</div>;

  return (
    <div>
      <h1>Home Page</h1>
    </div>
  );
};

export default Home;
