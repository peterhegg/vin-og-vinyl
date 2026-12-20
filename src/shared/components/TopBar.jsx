import { useFocusOnMount } from "../useFocusOnMount.js";
import IconButton from "./IconButton.jsx";

/**
 * Top bar of a sub-view (detail, form, add): a way out on the left and, when
 * given, the screen's name as its <h1>. The heading takes focus on mount so a
 * screen-reader user lands on the new screen instead of where the list was
 * (WCAG 2.4.3). A screen that names itself in its body passes no `title`, and
 * one that opens with the cursor in a field passes `focusTitle={false}`.
 */
export default function TopBar({ icon = "back", label = "Tilbake", onNav, title, focusTitle = true, children }) {
  const ref = useFocusOnMount(focusTitle);
  return (
    <header className="topbar">
      <IconButton icon={icon} label={label} onClick={onNav} />
      {title ? (
        <h1 className="topbar-title" ref={ref} tabIndex={-1}>
          {title}
        </h1>
      ) : (
        <span className="grow" />
      )}
      {children}
    </header>
  );
}
