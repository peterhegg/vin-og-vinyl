import { useState } from "react";

/**
 * Text input for a comma-separated list (grapes, formats, genres). The text is
 * kept as typed while the field has focus: rebuilding it from the list on
 * every keystroke would eat the comma and the space the user just wrote.
 * `parse` turns the text into the list; extra props go to the <input>.
 */
export default function CommaListInput({ items, onChange, parse, ...inputProps }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      {...inputProps}
      value={draft ?? items.join(", ")}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(parse(e.target.value));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
