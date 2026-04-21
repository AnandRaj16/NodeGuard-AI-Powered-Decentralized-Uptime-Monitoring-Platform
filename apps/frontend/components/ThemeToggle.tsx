"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
    const { resolvedTheme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const isDark = mounted && resolvedTheme === "dark";

    function toggle() {
        setTheme(isDark ? "light" : "dark");
    }

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-700 dark:bg-[#1C1C22] dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-zinc-50"
        >
            {/* Render a neutral icon on the server to avoid hydration mismatch,
                then swap to the correct one once mounted. */}
            {!mounted ? (
                <Sun className="h-4 w-4 opacity-0" />
            ) : isDark ? (
                <Sun className="h-4 w-4" />
            ) : (
                <Moon className="h-4 w-4" />
            )}
        </button>
    );
}
