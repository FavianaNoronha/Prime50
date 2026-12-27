import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { CodeForm } from "@/components/CodeForm";
import { SignOut } from "@/components/SignOut";
import { getHalfway, getUser, homeFor } from "@/lib/auth";
import { BRAND } from "@/lib/catalog";
import { setupSecret } from "@/lib/second-step";
import { setupLink } from "@/lib/totp";

export const metadata: Metadata = { title: "Sign-in code", robots: { index: false } };

export default async function Page() {
  const half = await getHalfway();
  if (!half) { const user = await getUser(); redirect(user ? homeFor(user.role) : "/login"); }
  const secret = half.codeSetAt ? null : await setupSecret(half);
  const link = secret && setupLink(secret, half.email ?? half.name, BRAND);
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="display text-4xl">{secret ? "Set up your sign-in code" : "Enter your sign-in code"}</h1>
      {secret && link ? (
        <div className="mt-4 space-y-4">
          <p>Admin accounts can see every family, so they need a password and a code from your phone.</p>
          <ol className="list-decimal space-y-3 pl-5">
            <li>Install an authenticator app, such as Google Authenticator or Microsoft Authenticator.</li>
            <li>In the app, add an account and scan this picture.
              {/* eslint-disable-next-line @next/next/no-img-element -- made here, never sent anywhere */}
              <img className="mt-3 rounded-[14px] bg-white p-2" src={await QRCode.toDataURL(link, { width: 440, margin: 2 })} width={220} height={220} alt="Setup picture for your authenticator app" />
              <a className="link inline-flex min-h-11 items-center" href={link}>On your phone already? Open the app</a>
              <p className="text-sm text-muted">Or type this key: <span className="break-all font-mono font-semibold text-ink" data-key={secret}>{secret.match(/.{4}/g)!.join(" ")}</span></p></li>
            <li>Type the six numbers the app shows.</li>
          </ol>
        </div>
      ) : <p className="mt-2 text-muted">Open your authenticator app and type the six numbers for {BRAND}. If you do not have your phone, use one of your backup codes.</p>}
      <div className="card mt-6 p-5"><CodeForm /></div>
      <div className="mt-4"><SignOut /></div>
    </div>
  );
}
