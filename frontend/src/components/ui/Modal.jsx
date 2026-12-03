import { useEffect, useRef } from "react";
import { FaTimes } from "react-icons/fa";

const SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

/**
 * Accessible dialog shell: Escape closes it, the page behind stops scrolling,
 * and focus moves inside so keyboard users are not stranded.
 */
const Modal = ({ isOpen, onClose, title, children, size = "md" }) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    // Give the dialog a beat to render before moving focus. Prefer the first
    // form field over the header's close button.
    const focusTimer = window.setTimeout(() => {
      const field = dialogRef.current?.querySelector(
        "input:not([type='hidden']), textarea, select",
      );
      const fallback = dialogRef.current?.querySelector(
        "button, [href], [tabindex]:not([tabindex='-1'])",
      );
      (field || fallback)?.focus();
    }, 30);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        className={`modal-content ${SIZE_CLASSES[size] || SIZE_CLASSES.md}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-700 px-5 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">
              Inkwell
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight text-slate-100">
              {title || "Dialog"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-ghost h-9 w-9 shrink-0 rounded-full p-0"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
