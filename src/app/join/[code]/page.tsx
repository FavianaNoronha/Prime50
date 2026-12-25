import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { JoinButton } from "@/components/JoinButton";
import { getUser } from "@/lib/auth";
import { findInvite } from "@/lib/circle";
import { CAN, CAN_KEYS } from "@/lib/circle-rules";
import { firstName } from "@/lib/format";

export const metadata: Metadata = { title: "Join a family circle", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [user, link] = await Promise.all([getUser(), /^[A-Z0-9]{10}$/i.test(code) ? findInvite(code) : null]);
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      {!link ? <><h1 className="display text-4xl">This invitation cannot be used</h1><p className="mt-3">It has run out or was already used. Please ask the person who sent it for a new one.</p><Link href="/" className="btn btn-quiet mt-5">Go to the home page</Link></> : <>
        <h1 className="display text-4xl">{firstName(link.invitedBy)} invites you to help look after {firstName(link.parent.fullName)}</h1>
        <div className="card mt-6 space-y-4 p-5">
          <p>You will share a to-do list, and you will see:</p>
          <ul className="list-disc space-y-1 pl-5">{CAN_KEYS.filter((k) => link[k]).map((k) => <li key={k}><strong>{CAN[k].label}.</strong> {CAN[k].what}.</li>)}</ul>
          {!user ? <div className="flex flex-wrap gap-3"><Link className="btn btn-primary" href={`/register?join=${code}`}>Create an account</Link><Link className="btn btn-quiet" href={`/login?join=${code}`}>I have an account</Link></div>
            : user.role === "PAYER" ? <><p className="text-sm text-muted">Joining as {user.name}.</p><JoinButton code={code} /></>
              : <><p>You are signed in as {user.name}. Please sign out and use your own family account.</p><ActionButton url="/api/auth/logout" method="POST" then={`/login?join=${code}`}>Sign out</ActionButton></>}
        </div></>}
    </div>
  );
}
