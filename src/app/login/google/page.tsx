import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleDemo } from "@/components/JoinForms";
import { googleReady, googleReal } from "@/lib/google";

export const metadata: Metadata = { title: "Test sign-in" };

export default function Page() {
  if (googleReal() || !googleReady()) notFound();
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="display text-4xl">Google will open here</h1>
      <p className="mb-6 mt-2">This is a test version, so it stands in for Google. On the real site, Google shows its own page and tells us only your name and email. Use a made-up name.</p>
      <div className="card p-5"><GoogleDemo /></div>
    </div>
  );
}
