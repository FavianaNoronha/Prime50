import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DetailsForm } from "@/components/JoinForms";
import { getUser, homeFor } from "@/lib/auth";
import { safeNext } from "@/lib/google-arrive";
import { invitedAs, readProof } from "@/lib/new-person";
import { showPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "A few details" };

export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  const [proof, user, q] = await Promise.all([readProof(), getUser(), searchParams]);
  if (!proof) redirect(user ? homeFor(user.role) : "/register");
  const invited = await invitedAs(proof), byPhone = "phone" in proof;
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="display text-4xl">A few details</h1>
      <p className="mb-6 mt-2 text-muted">{byPhone ? `${showPhone(proof.phone)} is confirmed.` : `${proof.name || "Your Google account"} is confirmed.`} Already have an account with an email and password? <Link className="link" href="/login">Sign in there</Link> and add this under My account.</p>
      <div className="card p-5"><DetailsForm byPhone={byPhone} name={byPhone ? "" : proof.name} helper={q.as === "helper"} next={safeNext(q.next ?? null)} invited={invited.map((m) => ({ id: m.id, member: m.fullName, by: m.payer.name }))} /></div>
      <p className="mt-4 text-sm text-muted">By going on you agree to our <Link className="link" href="/terms">terms</Link>. Our <Link className="link" href="/privacy">privacy page</Link> says what we keep and why.</p>
    </div>
  );
}
