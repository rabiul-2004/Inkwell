/**
 * Inkwell wordmark: a small ink-drop seal plus a serif name. Used in the
 * header and on the auth screen so the brand has one consistent shape.
 */
const Brand = ({ compact = false, className = "" }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <span
      className="ink-dot flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
      aria-hidden="true"
    >
      ✒
    </span>
    <span className="flex flex-col leading-none">
      <span className="font-display text-xl font-semibold tracking-tight text-slate-100">
        Inkwell
      </span>
      {!compact && (
        <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.28em] text-slate-400">
          Slow chat
        </span>
      )}
    </span>
  </div>
);

export default Brand;
