import { useSyncExternalStore } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./components/Home";
import AuthPage from "./components/AuthPage";
import ChatPage from "./components/ChatPage";
import NotFound from "./components/NotFound";
import { ToastContainer, Bounce } from "react-toastify";
import { getTheme, subscribeToTheme } from "./lib/theme";

function App() {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, () => "light");

  return (
    <BrowserRouter>
      <ToastContainer
        position="bottom-center"
        autoClose={2600}
        hideProgressBar
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={theme}
        transition={Bounce}
      />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/chats" element={<ChatPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
