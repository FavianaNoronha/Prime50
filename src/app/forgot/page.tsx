import type { Metadata } from "next";
import { ForgotForm } from "@/components/PasswordForms";

export const metadata: Metadata = { title: "Forgot password" };
export default function Page() {
  return <div className="mx-auto max-w-md px-4 py-12"><h1 className="display text-4xl">Forgot your password?</h1><p className="mb-6 mt-2 text-muted">We will email you a link to choose a new one.</p><div className="card p-5"><ForgotForm /></div></div>;
}
