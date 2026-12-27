"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function LoginPhone({ parentId, name, phone, joined }: { parentId: string; name: string; phone: string; joined: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  if (joined) return <p>{name} signs in on their own phone.</p>;
  return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setError(""); setSaved(false); try { await call(`/api/parents/${parentId}/login-phone`, "PUT", { phone: new FormData(e.currentTarget).get("phone") }); setSaved(true); router.refresh(); } catch (x) { setError((x as Error).message); } }}>
      <p>Add {name}&rsquo;s own mobile number. On their phone they open the sign-in page, type the number and the code we send, and say yes. No password to remember.</p>
      <div><label className="label" htmlFor="lp">{name}&rsquo;s mobile number</label><input id="lp" name="phone" type="tel" className="field" defaultValue={phone} autoComplete="off" maxLength={25} /></div>
      <ErrorNote>{error}</ErrorNote>{saved && <p role="status" className="font-semibold text-teal">Saved. {name} can sign in with it now.</p>}<button className="btn btn-primary">Save</button>
    </form>
  );
}
