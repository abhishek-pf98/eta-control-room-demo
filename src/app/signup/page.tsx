import type { Metadata } from "next";
import { AuthForm } from "../login/login-form";
import { AuthShell } from "../login/auth-shell";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell title="Create your account" subtitle="Free while in early access. No card needed.">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
