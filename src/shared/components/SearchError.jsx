import { isKeyRequired, searchErrorText } from "../searchErrors.js";
import KeyRequiredNotice from "./KeyRequiredNotice.jsx";

/** A failed lookup, in words. A missing device key gets its button to the settings. */
export default function SearchError({ error, service, tip, role }) {
  if (!error) return null;
  if (isKeyRequired(error)) return <KeyRequiredNotice />;
  return (
    <p className="error-text" role={role}>
      {searchErrorText(error, service, { tip })}
    </p>
  );
}
