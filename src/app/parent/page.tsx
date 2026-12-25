import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LiveRefresh } from "@/components/LiveRefresh";
import { MemberShell } from "@/components/MemberShell";
import { SeniorHome } from "@/components/SeniorHome";
import { ForceSenior } from "@/components/ForceSenior";
import { memberContext, seniorProps } from "@/lib/member";

export const metadata: Metadata = { title: "Home" };

export default async function Page() {
  const { user, parent } = await memberContext();
  if (!parent) redirect("/dashboard");
  return (
    <MemberShell user={user} parent={parent}>
      <ForceSenior />
      <LiveRefresh />
      <SeniorHome {...await seniorProps(user, parent)} />
    </MemberShell>
  );
}
