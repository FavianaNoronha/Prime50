import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/PasswordForms";

// The link holds a secret, so it is not passed on to any other site.
export const metadata: Metadata = { title: "Choose a password", referrer: "no-referrer", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <div className="mx-auto max-w-md px-4 py-12"><h1 className="display mb-6 text-4xl">Choose a new password</h1>{token ? <div className="card p-5"><ResetForm token={token} /></div> : <p>This link is not complete. <Link className="link" href="/forgot">Ask for a new one</Link>.</p>}</div>;
}
