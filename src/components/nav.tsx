"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Columns3, GitCompareArrows, LayoutDashboard, ScatterChart, Send } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Today", icon: LayoutDashboard },
  { href: "/outreach", label: "Outreach", icon: Send },
  { href: "/pipeline", label: "Pipeline", icon: Columns3 },
  { href: "/insights", label: "Insights", icon: ScatterChart },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
];

function isActive(path: string, href: string) {
  if (href === "/") return path === "/";
  return path.startsWith(href) || (href === "/pipeline" && path.startsWith("/deals"));
}

export function SideNav() {
  return (
    <Suspense fallback={<SideNavView path="" />}>
      <SideNavLive />
    </Suspense>
  );
}
function SideNavLive() {
  return <SideNavView path={usePathname()} />;
}
function SideNavView({ path }: { path: string }) {
  return (
    <nav className="hidden lg:flex fixed inset-y-0 left-0 w-[88px] flex-col items-center gap-2 py-5 border-r border-line bg-surface/70 backdrop-blur z-30">
      <div className="size-11 rounded-2xl bg-accent text-accent-ink grid place-items-center font-bold mb-4">CR</div>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            className={`group flex w-[72px] flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-medium transition ${
              active ? "bg-accent-soft text-ink" : "text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.8} className={active ? "text-accent" : ""} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavView path="" />}>
      <BottomNavLive />
    </Suspense>
  );
}
function BottomNavLive() {
  return <BottomNavView path={usePathname()} />;
}
function BottomNavView({ path }: { path: string }) {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-surface/90 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-ink" : "text-muted"}`}
            >
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} className={active ? "text-accent" : ""} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
