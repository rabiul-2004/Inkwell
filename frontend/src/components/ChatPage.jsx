import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";
import SideDrawer from "./ChatPageComponents/SideDrawer";
import MyChats from "./ChatPageComponents/MyChats";
import ChatBox from "./ChatPageComponents/ChatBox";
import Header from "./ChatPageComponents/Header";
import GroupChatModal from "./ChatPageComponents/GroupChatModal";

const ChatPage = () => {
  const { user } = ChatState();
  const navigate = useNavigate();
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  useEffect(() => {
    if (!user) navigate("/login");
  }, [user, navigate]);

  if (!user) return null;

  return (
    <div className="h-screen flex flex-col">
      <Header />
      <SideDrawer onGroupClick={() => setIsGroupModalOpen(true)} />
      <div className="flex flex-1 p-2 gap-2 overflow-hidden">
        <MyChats />
        <ChatBox />
      </div>
      <GroupChatModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
      />
    </div>
  );
};

export default ChatPage;
