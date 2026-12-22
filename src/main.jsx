import "./shared/pairingLink.js"; // first: takes the key out of the address
import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/index.css";
import App from "./App.jsx";
import ErrorBoundary from "./shared/components/ErrorBoundary.jsx";

// Inside another site's frame the app shows only a link out. GitHub Pages cannot
// send frame-ancestors (index.html), so this is what stops a page from laying the
// app under its own buttons there. A frame we may not even look at counts as framed.
const framed = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

ReactDOM.createRoot(document.getElementById("root")).render(
  framed ? (
    <p>
      <a href={window.location.href} target="_top" rel="noopener">
        Åpne Vin og vinyl
      </a>
    </p>
  ) : (
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  )
);
