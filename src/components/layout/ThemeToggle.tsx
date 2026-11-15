import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreference } from "@/lib/preferences";

type ThemePreference = "system" | "light" | "dark";
type Theme = "light" | "dark";

export function ThemeToggle() {
  const { value: preference, save } = usePreference<ThemePreference>("appearance", "system");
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
    save.mutate(nextPreference);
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
