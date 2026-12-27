import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { Scene } from "@/components/Scene";
import { AuthForm } from "@/components/AuthForm";
import { WaysIn } from "@/components/WaysIn";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ searchParams }: { searchParams: Promise<{ join?: string }> }) {
  const user = await getUser(), { join } = await searchParams;
  // Someone who came from an invitation goes back to it.
  const next = join && /^[A-Z0-9]{10}$/i.test(join) ? `/join/${join}` : undefined;
  if (user) redirect(next ?? homeFor(user.role));
  return (
    <div className="grid bg-sky lg:min-h-[44rem] lg:grid-cols-[1fr_1fr]">
    <div className="bg-mist px-4 py-12"><div className="mx-auto max-w-md">
      <h1 className="display text-4xl">Join the club</h1>
      <p className="mb-6 mt-2 text-muted">Set up your account, then add the member. Already joined? <Link className="link" href={next ? `/login?join=${join}` : "/login"}>Sign in</Link></p>
      <WaysIn next={next} />
      <div className="card p-5"><AuthForm kind="register" next={next} /></div>
      <p className="mt-4 text-sm text-muted">By creating an account you agree to our <Link className="link" href="/terms">terms</Link>. Our <Link className="link" href="/privacy">privacy page</Link> says what we keep and why.</p>
    </div></div>
    <Scene className="h-[260px] w-full lg:h-full" />
    </div>
  );
}
