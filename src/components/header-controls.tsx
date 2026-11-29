"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Moon, RefreshCw, Sun } from "lucide-react";
import { logout, refreshData } from "@/app/actions";
import { useTheme } from "./chart";

export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("cr-theme", next);
        } catch {}
      }}
      className="size-10 grid place-items-center rounded-xl border border-line bg-surface hover:bg-surface-2"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function RefreshButton() {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      aria-label="Refresh data from Notion"
      title="Refresh data from Notion"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await refreshData();
          router.refresh();
        })
      }
      className="h-10 px-3 inline-flex items-center gap-2 rounded-xl border border-line bg-surface hover:bg-surface-2 text-sm font-medium disabled:opacity-60"
    >
      <RefreshCw size={16} className={pending ? "animate-spin" : ""} />
      <span className="hidden sm:inline">{pending ? "Refreshing" : "Refresh"}</span>
    </button>
  );
}

export function LogoutButton() {
  return (
    <form action={logout}>
      <button
        aria-label="Sign out"
        title="Sign out"
        className="size-10 grid place-items-center rounded-xl border border-line bg-surface hover:bg-surface-2 text-muted"
      >
        <LogOut size={16} />
      </button>
    </form>
  );
}
