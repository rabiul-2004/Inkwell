import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatState } from "../Context/ChatProvider";
import SideDrawer from "./ChatPageComponents/SideDrawer";
import MyChats from "./ChatPageComponents/MyChats";
import ChatBox from "./ChatPageComponents/ChatBox";
import Header from "./ChatPageComponents/Header";
import GroupChatModal from "./ChatPageComponents/GroupChatModal";

const ChatPage = () => {
  const { user, authStatus, selectedChat } = ChatState();
  const navigate = useNavigate();
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  useEffect(() => {
    if (authStatus === "guest") navigate("/login", { replace: true });
  }, [authStatus, navigate]);

  if (authStatus === "loading") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6">
        <div className="animate-fade text-center">
          <span className="ink-dot mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full text-lg text-white">
            ✒
          </span>
          <p className="font-display text-2xl text-slate-100">Opening your inbox…</p>
          <p className="mt-2 text-sm text-slate-400">Restoring your session securely.</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <a
        href="#conversation"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-slate-800 focus:px-4 focus:py-2 focus:text-sm focus:text-slate-100"
      >
        Skip to conversation
      </a>

      <Header />
      <SideDrawer onGroupClick={() => setIsGroupModalOpen(true)} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 gap-3 overflow-hidden p-2.5 sm:p-4">
        <div
          className={`h-full w-full md:w-[21rem] md:shrink-0 ${
            selectedChat ? "hidden md:block" : "block"
          }`}
        >
          <MyChats />
        </div>

        <div
          id="conversation"
          tabIndex={-1}
          className={`h-full min-w-0 flex-1 outline-none ${selectedChat ? "flex" : "hidden md:flex"}`}
        >
          <ChatBox />
        </div>
      </main>

      <GroupChatModal isOpen={isGroupModalOpen} onClose={() => setIsGroupModalOpen(false)} />
    </div>
  );
};

export default ChatPage;
