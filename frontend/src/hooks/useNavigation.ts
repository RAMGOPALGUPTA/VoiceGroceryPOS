import type { Store } from "./useStore";
import { useEffect, useState, useRef } from "react";
import { type Sale } from "../lib/api";

export function useNavigation(setPage: Store["setPage"]) {
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [darkMode, setDarkMode] = useState(
    () => window.localStorage.getItem("voicepos-theme") === "dark",
  );
  const [showHelp, setShowHelp] = useState(false);
  const [refundCandidate, setRefundCandidate] = useState<Sale | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    window.localStorage.setItem("voicepos-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => {
    const hotkey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPage("sale");
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  }, []);

  return {
    showAdd,
    setShowAdd,
    showImport,
    setShowImport,
    darkMode,
    setDarkMode,
    showHelp,
    setShowHelp,
    refundCandidate,
    setRefundCandidate,
    refundReason,
    setRefundReason,
    searchRef,
  };
}
