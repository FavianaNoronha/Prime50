import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ searchParams }: { searchParams: Promise<{ join?: string }> }) {
  const user = await getUser(), { join } = await searchParams;
  // Someone who came from an invitation goes back to it.
  const next = join && /^[A-Z0-9]{10}$/i.test(join) ? `/join/${join}` : undefined;
  if (user) redirect(next ?? homeFor(user.role));
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="display text-4xl">Join the club</h1>
      <p className="mb-6 mt-2 text-muted">Set up your account, then add the member. Already joined? <Link className="link" href={next ? `/login?join=${join}` : "/login"}>Sign in</Link></p>
      <div className="card p-5"><AuthForm kind="register" next={next} /></div>
    </div>
  );
}
