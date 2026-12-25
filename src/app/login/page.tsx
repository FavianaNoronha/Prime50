import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page() {
  const user = await getUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="display text-4xl">Welcome back</h1>
      <p className="mb-6 mt-2 text-muted">New here? <Link className="link" href="/register">Create an account</Link></p>
      <div className="card p-5"><AuthForm kind="login" /></div>
    </div>
  );
}
