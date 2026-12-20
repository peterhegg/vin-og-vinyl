import { useRef } from "react";
import Icon from "./Icon.jsx";
import IconButton from "./IconButton.jsx";

/**
 * Search input with the app's own icon and clear button (the browser's blue ×
 * is hidden in CSS). `label` is the accessible name; the placeholder is only a
 * hint. Extra props go to the <input>.
 */
export default function SearchField({ value, onChange, label, placeholder, inputRef, ...inputProps }) {
  const ownRef = useRef(null);
  const ref = inputRef ?? ownRef;
  return (
    <div className="searchfield">
      <Icon name="search" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        autoComplete="off"
        {...inputProps}
      />
      {value && (
        <IconButton
          icon="close"
          label="Tøm søkefeltet"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
        />
      )}
    </div>
  );
}
