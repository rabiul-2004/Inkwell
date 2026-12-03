const VARIANT_CLASSES = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-primary bg-red-600 text-white hover:bg-red-700 [box-shadow:0_2px_0_#991b1b]",
  ghost: "btn-ghost",
};

/**
 * One button primitive for the whole app. Variants map to CSS classes in
 * index.css so hover/focus behaviour stays consistent.
 */
const Button = ({
  children,
  onClick,
  variant = "primary",
  disabled = false,
  loading = false,
  type = "button",
  className = "",
  ...props
}) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={`${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${className}`}
    {...props}
  >
    {loading ? (
      <span className="inline-flex items-center justify-center gap-2">
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
        <span>Working…</span>
      </span>
    ) : (
      children
    )}
  </button>
);

export default Button;
