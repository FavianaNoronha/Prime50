import { googleReady } from "@/lib/google";
import { phoneReady } from "@/lib/phone-code";
import { GoogleButton } from "./GoogleButton";
import { PhoneForm } from "./PhoneForm";

/** Mobile number and Google, above the email form. Each one shows only when it works. */
export function WaysIn({ next, as }: { next?: string; as?: "helper" }) {
  const phone = phoneReady(), google = googleReady();
  if (!phone && !google) return null;
  return (
    <>
      <div className="card space-y-4 p-5">
        {phone && <PhoneForm next={next} as={as} />}
        {google && <GoogleButton query={as ? `?as=${as}` : next ? `?next=${encodeURIComponent(next)}` : ""} />}
      </div>
      {!as && <p className="my-5 flex items-center gap-3 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>}
    </>
  );
}
