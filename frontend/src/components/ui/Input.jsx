const Input = ({
  type = "text",
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  className = "",
  name,
  onKeyDown,
  min,
  maxLength,
  autoFocus,
  ...props
}) => {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      name={name}
      onKeyDown={onKeyDown}
      min={min}
      maxLength={maxLength}
      autoFocus={autoFocus}
      className={`input-field ${className}`}
      {...props}
    />
  );
};

export default Input;
