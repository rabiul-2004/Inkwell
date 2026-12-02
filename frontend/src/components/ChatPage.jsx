import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";
import SideDrawer from "./ChatPageComponents/SideDrawer";
import MyChats from "./ChatPageComponents/MyChats";
import ChatBox from "./ChatPageComponents/ChatBox";
import Header from "./ChatPageComponents/Header";
import GroupChatModal from "./ChatPageComponents/GroupChatModal";

const ChatPage = () => {
  const { user, authStatus } = ChatState();
  const navigate = useNavigate();
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  useEffect(() => {
    if (authStatus === "guest") navigate("/login", { replace: true });
  }, [authStatus, navigate]);

  if (authStatus === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-400">
        Loading your chats...
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex h-screen flex-col bg-slate-900">
      <Header />
      <SideDrawer onGroupClick={() => setIsGroupModalOpen(true)} />
      <div className="flex flex-1 gap-3 overflow-hidden p-3">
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
