import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { DEMO } from "@/lib/mode";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  if (DEMO) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center px-4">
      <div className="card w-full max-w-sm p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="size-10 rounded-xl bg-accent grid place-items-center text-accent-ink font-bold">CR</div>
          <div>
            <div className="font-semibold text-lg leading-tight">ETA Control Room</div>
            <div className="text-sm text-muted">Private. Deal data under NDA.</div>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
