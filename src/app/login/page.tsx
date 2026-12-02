import type { Metadata } from "next";
import { AuthForm } from "./login-form";
import { AuthShell } from "./auth-shell";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Log in to your deal agent.">
      <AuthForm mode="login" />
    </AuthShell>
  );
}
