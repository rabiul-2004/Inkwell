import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Login from "./AuthComponents/Login";
import Signup from "./AuthComponents/Signup";
import Brand from "./ui/Brand";
import ThemeToggle from "./ui/ThemeToggle";
import { ChatState } from "../Context/ChatProvider";

const FEATURES = [
  {
    title: "Rooms with a pulse",
    body: "Presence, typing and read state without the noisy dashboards.",
  },
  {
    title: "Private by default",
    body: "Sessions rotate quietly. Your token never touches local storage.",
  },
  {
    title: "Quietly fast",
    body: "Messages land instantly over an authenticated socket.",
  },
];

const AuthPage = () => {
  const [activeTab, setActiveTab] = useState("login");
  const { authStatus } = ChatState();
  const navigate = useNavigate();

  useEffect(() => {
    if (authStatus === "authenticated") navigate("/chats", { replace: true });
  }, [authStatus, navigate]);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle />
      </div>

      <div className="mx-auto grid min-h-[100dvh] w-full max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-16">
        <section className="animate-fade hidden flex-col lg:flex">
          <Brand className="mb-12" />

          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.32em] text-primary">
            A quieter inbox
          </p>
          <h1 className="font-display max-w-xl text-5xl font-semibold leading-[1.08] tracking-tight text-slate-100 xl:text-6xl">
            Conversations with a little more soul.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-slate-400">
            Inkwell is a small-group messenger built for people, not feeds. Open a room, leave a
            thought, and pick it up later.
          </p>

          <div className="mt-12 grid max-w-lg gap-6" role="list">
            {FEATURES.map((feature, index) => (
              <div key={feature.title} className="flex gap-4" role="listitem">
                <span
                  className="font-display mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-sm text-primary"
                  aria-hidden="true"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">{feature.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="animate-rise surface-card mx-auto w-full max-w-[440px] rounded-3xl p-6 sm:p-8">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Brand compact />
          </div>

          <div className="mb-7">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-100">
              {activeTab === "login" ? "Welcome back" : "Pull up a chair"}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {activeTab === "login"
                ? "Sign in to pick up where you left off."
                : "Create an account and start a first conversation."}
            </p>
          </div>

          <div
            className="mb-7 grid grid-cols-2 rounded-xl border border-slate-700 bg-slate-900/60 p-1"
            role="tablist"
            aria-label="Authentication"
          >
            {["login", "signup"].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`auth-tab-${tab}`}
                aria-selected={activeTab === tab}
                aria-controls={`auth-panel-${tab}`}
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition-all duration-200 ${
                  activeTab === tab
                    ? "bg-slate-800 text-slate-100 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`auth-panel-${activeTab}`}
            aria-labelledby={`auth-tab-${activeTab}`}
          >
            {activeTab === "login" ? <Login /> : <Signup />}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AuthPage;
