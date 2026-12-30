import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LiveRefresh } from "@/components/LiveRefresh";
import { MemberShell } from "@/components/MemberShell";
import { MemberHome } from "@/components/MemberHome";
import { memberContext, memberHome } from "@/lib/member";
import { isMember } from "@/lib/view";

export const metadata: Metadata = { title: "Home" };

export default async function Page() {
  const { user, parents, parent } = await memberContext();
  if (!parent || !isMember(user, parent)) redirect("/dashboard");
  return (
    <MemberShell user={user} parent={parent}>
      <LiveRefresh />
      <MemberHome {...await memberHome(user, parents, parent)} />
    </MemberShell>
  );
}
