import { Link } from "react-router-dom";
import Brand from "./ui/Brand";

const NotFound = () => (
  <main className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
    <Brand />
    <p className="mt-8 font-display text-5xl tracking-tight text-slate-100">404</p>
    <h1 className="mt-3 font-display text-2xl text-slate-200">This page is unwritten</h1>
    <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
      The link may be out of date, or the page may have moved.
    </p>
    <Link to="/" className="btn-primary mt-6">
      Back to Inkwell
    </Link>
  </main>
);

export default NotFound;
