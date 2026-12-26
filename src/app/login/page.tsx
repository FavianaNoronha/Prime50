import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { Scene } from "@/components/Scene";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ join?: string; visit?: string }> }) {
  const user = await getUser(), { join, visit } = await searchParams;
  // Someone who came from an invitation goes back to it. A visit prepared in the guide goes on to the booking page.
  const next = join && /^[A-Z0-9]{10}$/i.test(join) ? `/join/${join}` : visit ? "/dashboard/book" : undefined;
  if (user) redirect(next ?? homeFor(user.role));
  return (
    <div className="grid bg-sky lg:min-h-[44rem] lg:grid-cols-[1fr_1fr]">
    <div className="bg-mist px-4 py-12"><div className="mx-auto max-w-md">
      <h1 className="display text-4xl">Welcome back</h1>
      <p className="mb-6 mt-2 text-muted">New here? <Link className="link" href={join && next ? `/register?join=${join}` : "/register"}>Create an account</Link></p>
      <div className="card p-5"><AuthForm kind="login" next={next} /></div>
      <p className="mt-4"><Link className="link" href="/forgot">Forgot your password?</Link></p>
    </div></div>
    <Scene className="h-[260px] w-full lg:h-full" />
    </div>
  );
}
