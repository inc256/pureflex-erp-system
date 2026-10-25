import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

type ThemePreference = "system" | "light" | "dark";
type Theme = "light" | "dark";
const THEME_STORAGE_KEY = "pureflex-theme";

function readPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
  } catch (error) {
    console.error("Unable to read the saved appearance preference.", error);
    return "system";
  }
}

export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>(readPreference);
  const [systemTheme, setSystemTheme] = useState<Theme>(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
  );
  const theme = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = () => setSystemTheme(media.matches ? "dark" : "light");
    updateSystemTheme();
    media.addEventListener("change", updateSystemTheme);
    return () => media.removeEventListener("change", updateSystemTheme);
  }, [preference]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme]);

  const cycleTheme = () => {
    const nextPreference: ThemePreference =
      preference === "system" ? "light" : preference === "light" ? "dark" : "system";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    } catch (error) {
      console.error("Unable to save the appearance preference.", error);
    }
    setPreference(nextPreference);
  };
  const nextPreference =
    preference === "system" ? "light" : preference === "light" ? "dark" : "system";
  const nextTheme = nextPreference === "system" ? "device" : nextPreference;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0"
      aria-label={`Appearance: ${preference} (${theme}). Switch to ${nextTheme} mode`}
      title={`Appearance: ${preference} (${theme}). Switch to ${nextTheme} mode`}
      onClick={cycleTheme}
    >
      {preference === "system" ? <Monitor /> : theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
