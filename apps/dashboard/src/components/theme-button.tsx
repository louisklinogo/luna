"use client";

import { useEffect } from "react";
import { RiMoonLine, RiSunLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

const storageKey = "luna:theme";

export function ThemeButton() {
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    const dark = saved === "dark" || (saved !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  function toggleTheme() {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem(storageKey, dark ? "dark" : "light");
  }

  return (
    <Button variant="ghost" size="icon" aria-label="Toggle color theme" onClick={toggleTheme}>
      <RiMoonLine aria-hidden className="dark:hidden" />
      <RiSunLine aria-hidden className="hidden dark:block" />
    </Button>
  );
}
