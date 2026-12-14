import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource/noto-sans-sinhala";
import App from "./App";
import { VaultProvider } from "./components/VaultProvider";
import "./styles/tokens.css";
import "./styles/motion.css";
import "./index.css";

class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("App crashed:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main role="alert" style={{ maxWidth: 560, margin: "15vh auto", padding: 24, fontFamily: "system-ui, sans-serif", color: "#222" }}>
          <h1>ZenSchedule couldn’t load</h1>
          <p>Something went wrong while displaying the app. Refresh the page to try again.</p>
          <pre style={{ whiteSpace: "pre-wrap", color: "#666" }}>{this.state.error.message}</pre>
        </main>
      );
    }

    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <VaultProvider>
        <App />
      </VaultProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
