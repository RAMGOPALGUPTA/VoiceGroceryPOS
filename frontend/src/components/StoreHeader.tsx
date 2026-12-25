import { CircleAlert, Moon, Sun } from "lucide-react";
import type { Register } from "../hooks/useRegister";

export function StoreHeader({
  health,
  error,
  refresh,
  darkMode,
  setDarkMode,
}: Pick<Register, "health" | "error" | "refresh" | "darkMode" | "setDarkMode">) {
  return (
    <>
      <header className="store-header">
        <div className="store-heading">
          <div className="store-overline">SMARTVOICE / RETAIL</div>
          <h1>
            Counter <span>01</span>
          </h1>
        </div>
        <div className="header-right">
          <button
            className="theme-switch"
            onClick={() => setDarkMode((current) => !current)}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label="Toggle dark mode"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}{" "}
            <span>{darkMode ? "Light mode" : "Dark mode"}</span>
          </button>
          <div
            className={"service-state " + (health === "Connected" ? "is-online" : "is-warn")}
          >
            <i />{" "}
            {health === "Connected"
              ? "Local system ready"
              : health === "Checking"
                ? "Connecting…"
                : health}
          </div>
          <div className="date-stamp">REGISTER · MAIN STORE</div>
        </div>
      </header>
      {error && (
        <div className="error-strip">
          <CircleAlert size={15} />
          {error}
          <button onClick={() => void refresh()}>Try again</button>
        </div>
      )}
    </>
  );
}
