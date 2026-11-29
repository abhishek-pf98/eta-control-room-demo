import { BottomNav, SideNav } from "@/components/nav";
import { DEMO } from "@/lib/mode";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SideNav />
      <div className="lg:pl-[88px] pb-24 lg:pb-10">
        {DEMO && (
          <div className="border-b border-line bg-accent-soft text-ink-2 text-xs sm:text-sm px-4 py-2 text-center">
            <span className="font-semibold text-ink">Demo</span> · every deal, broker and number here is made up. The real version runs on a private Notion workspace.
          </div>
        )}
        <main className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-5">{children}</main>
      </div>
      <BottomNav />
    </>
  );
}
