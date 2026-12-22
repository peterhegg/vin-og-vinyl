// The way from "Telefonen er ikke koblet til" to the settings that fix it. App.jsx
// supplies the navigation; the settings section asks here whether it was the target.

import { createContext } from "react";

/** Opens "Mer" at the connection section. */
export const ConnectContext = createContext(() => {});

let wanted = false;
export const wantConnection = () => {
  wanted = true;
};
export function takeWantedConnection() {
  const was = wanted;
  wanted = false;
  return was;
}
