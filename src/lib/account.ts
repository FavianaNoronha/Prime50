import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { HttpError } from "./api";
import { justSignedIn } from "./auth";
import { cancelBooking } from "./bookings";
import { DEMO_MODE } from "./catalog";
import { setRsvp } from "./clubs";
import { db } from "./db";
import { notifyOps } from "./notifications";
import { verifyPassword } from "./password";
import { isDemo } from "./phone";
import { removeUpload } from "./storage";
import { earnings, total } from "./earnings";

const GONE = "Deleted member";

/** Removes everything personal about one member. Visits stay as bare rows, because the money records point at them. */
async function eraseMember(p: ParentProfile) {
  const of = { parentId: p.id };
  const [docs, cards, bookings, expenses, reviews] = await Promise.all([
    db.emergencyVaultDoc.findMany({ where: of }), db.memoryPostcard.findMany({ where: of, include: { replies: true } }),
    db.booking.findMany({ where: of, include: { report: true, events: true } }), db.visitExpense.findMany({ where: of }), db.visitReview.findMany({ where: of }),
  ]);
  const files = [
    ...docs.map((d) => d.fileUrl), ...cards.flatMap((c) => [c.audioUrl, c.photoUrl, ...c.replies.map((r) => r.audioUrl)]), ...expenses.map((e) => e.receiptUrl), ...reviews.map((r) => r.voiceNoteUrl),
    ...bookings.flatMap((b) => [b.report?.prescriptionImageUrl, ...b.events.map((e) => e.photoUrl)]),
  ].filter((x): x is string => !!x);
  const ids = { bookingId: { in: bookings.map((b) => b.id) } };
  await db.$transaction([
    db.medProposal.deleteMany({ where: of }), db.emergencyVaultDoc.deleteMany({ where: of }), db.docEvent.deleteMany({ where: of }),
    db.medication.deleteMany({ where: of }), db.medReminder.deleteMany({ where: of }), db.vitalLog.deleteMany({ where: of }),
    db.visitReport.deleteMany({ where: ids }), db.visitReview.deleteMany({ where: of }), db.companionPreference.deleteMany({ where: of }),
    db.scamCheckRequest.deleteMany({ where: of }), db.sosAlert.deleteMany({ where: of }), db.memoryPostcard.deleteMany({ where: of }),
    db.chaiCheckIn.deleteMany({ where: of }), db.chaiEscalation.deleteMany({ where: of }), db.voiceWellnessLog.deleteMany({ where: of }),
    db.whatsappLink.deleteMany({ where: of }), db.familyLink.deleteMany({ where: of }), db.familyTask.deleteMany({ where: of }), db.visitRequest.deleteMany({ where: of }), db.careMessage.deleteMany({ where: of }), db.memberDoctor.deleteMany({ where: of }),
    db.agentMessage.deleteMany({ where: { conversation: of } }), db.agentConversation.deleteMany({ where: of }),
    db.notificationLog.deleteMany({ where: { OR: [of, ids] } }),
    db.visitExpense.updateMany({ where: of, data: { receiptUrl: null, what: "Removed" } }),
    db.bookingEvent.updateMany({ where: ids, data: { note: null, photoUrl: null, lat: null, lng: null, byName: "Removed" } }),
    db.booking.updateMany({ where: of, data: { hospitalOrLocation: "Removed", doctorName: null, specialNotes: null, checklistJson: "[]", cancelledBy: null, checkInLat: null, checkInLng: null, liveLat: null, liveLng: null, liveAccuracy: null, liveAt: null } }),
    db.hospitalReferral.updateMany({ where: { createdParentId: p.id }, data: { patientName: GONE, familyContact: "Removed", familyPhone: "Removed", diagnosis: "Removed", careNeeded: "Removed" } }),
    db.parentProfile.update({ where: { id: p.id }, data: {
      fullName: GONE, userId: null, loginPhone: null, memberCardNumber: `DELETED-${p.id}`, relation: "Parent", age: 0, dob: null, is50PlusVerified: false, phone: null, address: "Removed", lat: null, lng: null, pincode: null, pinnedAt: null, pinnedBy: null, languages: "", bloodGroup: null, chronicConditions: null, allergies: null,
      preferredHospital: null, insurer: null, tpa: null, emergencyContactName: null, emergencyContactPhone: null, emergencyConsentSigned: false, emergencyConsentAt: null, emergencyConsentBy: null, voiceWellnessOptIn: false, voiceWellnessBy: null, voiceWellnessAt: null, liveLocationBy: null, liveLocationAt: null, medAlertsAt: null, careManagerId: null,
    } }),
  ]);
  // Last, so a file is never lost while something still points at it.
  for (const f of files) await removeUpload(f);
}

/** The person themself. The row stays without a name or address, because payments must be kept, and nobody can sign in to it. */
async function eraseUser(id: string) {
  for (const r of await db.eventRsvp.findMany({ where: { userId: id }, include: { event: true } })) {
    if (r.event.eventDate > new Date()) await setRsvp({ id } as User, r.eventId, false);
    else await db.eventRsvp.deleteMany({ where: { id: r.id } });
  }
  await db.$transaction([
    db.whatsappLink.deleteMany({ where: { userId: id } }), db.familyLink.deleteMany({ where: { userId: id } }),
    db.agentMessage.deleteMany({ where: { conversation: { userId: id } } }), db.agentConversation.deleteMany({ where: { userId: id } }), db.notificationLog.deleteMany({ where: { userId: id } }),
    db.supportCase.deleteMany({ where: { userId: id } }),
    db.subscription.updateMany({ where: { payerId: id, status: "ACTIVE" }, data: { status: "CANCELLED", creditsRemaining: 0 } }),
    db.user.update({ where: { id }, data: { name: "Deleted account", email: `deleted-${id}@deleted.invalid`, phone: null, phoneLogin: null, googleId: null, passwordHash: `deleted-${id}`, corporateAccountId: null, goodwillCredit: 0 } }),
  ]);
}

export async function deleteAccount(user: User, password: string) {
  if (DEMO_MODE && isDemo(user)) throw new HttpError(400, "Demo people cannot be deleted. Create your own account to try this.");
  if (user.hasPassword ? !verifyPassword(password, user.passwordHash) : !(await justSignedIn())) throw new HttpError(403, user.hasPassword ? "That password is not right." : "To be sure it is you, please sign out, sign in again, and delete the account within ten minutes.");

  if (user.role === "COMPANION") {
    const c = await db.companionProfile.findUniqueOrThrow({ where: { userId: user.id } });
    if (await db.booking.count({ where: { companionId: c.id, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } } })) {
      await notifyOps(`${user.name} wants to close their account but still has visits. Please move them to someone else.`);
      throw new HttpError(409, "You still have visits or a report to finish. We have asked the ops desk to move them, and then you can close your account.");
    }
    // Bank details go with the account, so money still owed must be sent first.
    if (total((await earnings(c.id)).filter((e) => !e.paid)) || (await db.payout.count({ where: { companionId: c.id, status: "READY" } }))) throw new HttpError(409, "We still owe you money for your visits. Please wait for that payout, and then close your account.");
    await db.jobOffer.updateMany({ where: { companionId: c.id, status: "OPEN" }, data: { status: "DECLINED", answeredAt: new Date() } });
    await db.communityEvent.updateMany({ where: { hostId: c.id, eventDate: { gt: new Date() } }, data: { hostId: null } });
    await db.companionProfile.update({ where: { id: c.id }, data: { isActive: false, takingJobs: false, aadhaarVerified: false, policeVerified: false, policeVerifiedAt: null, policeExpiresAt: null, baseLat: null, baseLng: null, credentialChecked: false, languages: "", qualification: "Removed" } });
    const papers = await db.helperPaper.findMany({ where: { companionId: c.id } });
    await db.$transaction([
      db.helperPaper.deleteMany({ where: { companionId: c.id } }), db.helperLesson.deleteMany({ where: { companionId: c.id } }), db.helperLeave.deleteMany({ where: { companionId: c.id } }), db.helperBank.deleteMany({ where: { companionId: c.id } }),
      db.companionProfile.update({ where: { id: c.id }, data: { photoUrl: null } }),
    ]);
    for (const p of papers) await removeUpload(p.fileUrl);
    await eraseUser(user.id);
    return;
  }
  if (user.role !== "PAYER" && user.role !== "PARENT") throw new HttpError(403, "Staff accounts are closed by an administrator.");

  const members = await db.parentProfile.findMany({ where: user.role === "PAYER" ? { payerId: user.id } : { userId: user.id } });
  const open = await db.booking.findMany({ where: { parentId: { in: members.map((m) => m.id) }, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } } });
  if (open.some((b) => b.status === "IN_PROGRESS" || b.status === "EN_ROUTE")) throw new HttpError(409, "A visit is happening now. Please delete the account when it is over.");
  // The usual cancellation rules apply, and the companion is told.
  for (const b of open) await cancelBooking(user, b.id);
  const owed = await db.booking.count({ where: { payerId: user.id, paymentStatus: "REFUND_DUE" } });
  if (user.role === "PAYER" && owed) await notifyOps(`An account was deleted that still has ${owed} refund${owed > 1 ? "s" : ""} due. The payment records are kept, so please send the money back.`);
  for (const m of members) {
    await eraseMember(m);
    // The member's own Easy Mode login goes too.
    if (m.userId && m.userId !== user.id) await eraseUser(m.userId);
  }
  await eraseUser(user.id);
}
