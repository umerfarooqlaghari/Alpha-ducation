import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="flex flex-1 justify-center bg-marker px-4 py-10 sm:items-center">
      <LoginForm />
    </div>
  );
}
