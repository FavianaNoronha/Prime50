import type { Metadata } from "next";
import Link from "next/link";
import { DeleteForm } from "@/components/PasswordForms";
import { PageHead } from "@/components/bits";
import { SignOut } from "@/components/SignOut";
import { CodeForm } from "@/components/CodeForm";
import { homeFor, needsCode, requirePage } from "@/lib/auth";
import { backupsLeft } from "@/lib/second-step";
import { GoogleButton } from "@/components/GoogleButton";
import { PhoneForm } from "@/components/PhoneForm";
import { googleReady } from "@/lib/google";
import { isDemo, showPhone } from "@/lib/phone";
import { phoneReady } from "@/lib/phone-code";
import { TextSize } from "@/components/UiMode";

export const metadata: Metadata = { title: "My account" };

export default async function Page() {
  const user = await requirePage(), staff = !["PAYER", "PARENT", "COMPANION"].includes(user.role);
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <PageHead title="My account" />
      <section className="card p-5"><dl className="space-y-2">{[["Name", user.name], ["Email", user.email ?? "Not added"], ["Phone", user.phone ?? "Not added"]].map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-x-4"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}</dl>
        <div className="mt-5 flex flex-wrap gap-3">{user.email && <Link className="btn btn-quiet" href="/forgot">{user.hasPassword ? "Change my password" : "Add a password"}</Link>}<SignOut /></div></section>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="font-semibold">Text size</h2><TextSize /></section>
      {(phoneReady() || googleReady()) && <section className="card space-y-4 p-5"><h2 className="font-semibold">Ways to sign in</h2>
        {phoneReady() && (user.phoneLogin ? <p>Mobile number: <strong>{showPhone(user.phoneLogin)}</strong></p> : <><p>Add your mobile number and sign in with a code, without a password.</p><PhoneForm add /></>)}
        {googleReady() && (user.googleId ? <p>Google: <strong>connected</strong></p> : <GoogleButton query="?add=1">Add Google</GoogleButton>)}</section>}
      {needsCode(user) && <section className="card p-5"><h2 className="mb-2 font-semibold">Change the phone for sign-in codes</h2>
        <p className="mb-4">You have {backupsLeft(user)} backup {backupsLeft(user) === 1 ? "code" : "codes"} left. To use a new phone or get new backup codes, type a code. You are signed out everywhere, and set it up again when you next sign in.</p><CodeForm renew /></section>}
      <section className="card p-5"><h2 className="mb-2 font-semibold">Help</h2><ul className="flex flex-wrap gap-x-6">{[["/contact", "Contact us"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([h, l]) => <li key={h}><Link className="link inline-flex min-h-11 items-center" href={h}>{l}</Link></li>)}</ul></section>
      {!staff && <section className="card p-5"><h2 className="mb-2 font-semibold">Delete my account</h2>
        <p className="mb-4">{user.role === "PAYER" ? "This removes you, every member you added, their health records, documents and voice notes. Coming visits are cancelled under the usual rules." : user.role === "PARENT" ? "This removes your health records, documents and voice notes, and your login. Coming visits are cancelled under the usual rules." : "This removes your name, contact details and checks. Finish or hand over your visits first."} Records of payments and visits stay for our accounts, without the name, address or any health details. It cannot be undone.</p>
        <DeleteForm role={user.role} demo={isDemo(user)} hasPassword={user.hasPassword} /></section>}
    </div>
  );
}
