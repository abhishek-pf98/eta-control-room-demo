import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { BottomNav, SideNav } from "@/components/nav";
import { DEMO_COOKIE } from "@/lib/session";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <>
      <SideNav />
      <div className="lg:pl-[88px] pb-24 lg:pb-10">
        <Suspense fallback={null}>
          <DemoBanner />
        </Suspense>
        <main className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-5">{children}</main>
      </div>
      <BottomNav />
    </>
  );
}

async function DemoBanner() {
  const demo = (await cookies()).get(DEMO_COOKIE)?.value === "1";
  if (!demo) return null;
  return (
    <div className="border-b border-line bg-accent-soft text-ink-2 text-xs sm:text-sm px-4 py-2 text-center">
      <span className="font-semibold text-ink">Demo</span> · every deal, broker and number here is made up.{" "}
      <Link href="/signup" className="underline underline-offset-2 text-ink">
        Create your own account
      </Link>
    </div>
  );
}
