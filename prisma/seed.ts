// Demo families for all three launch cities. Every person, number and record here is invented.
import { PrismaClient, type City, type MedSlot } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { fromIst, istDate } from "../src/lib/format";
import { service } from "../src/lib/catalog";
import { seedCircle } from "./seed-circle";
import { meanRating } from "../src/lib/review-rules";

const db = new PrismaClient();
const day = (offset: number, time = "10:00") => fromIst(istDate(new Date(Date.now() + offset * 86400_000)), time);
const pw = hashPassword("demo1234");
const checklist = (type: Parameters<typeof service>[0], done: number) =>
  JSON.stringify(service(type).checklist.map((label, i) => ({ label, done: i < done })));

async function main() {
  if (await db.user.count()) {
    console.log("Data already exists, so nothing was added. Use npm run db:reset to start again.");
    return;
  }
  const corp = await db.corporateAccount.create({
    data: { companyName: "Infosys (sample account)", contactEmail: "benefits@example.com", benefitCode: "INFOSYS-CARE25", discountPercent: 25, seatsTotal: 50, seatsUsed: 12 },
  });

  const user = (email: string, name: string, extra: object = {}) =>
    db.user.create({ data: { email: `${email}@demo.prime50.in`, name, passwordHash: pw, ...extra } });

  await user("admin", "Prime50 Ops Desk", { role: "ADMIN", phone: "+91 00000 00001" });
  await user("hospital", "KMC Discharge Desk", { role: "HOSPITAL_DESK" });
  await user("hr", "Infosys Benefits Team", { role: "HR_ADMIN", corporateAccountId: corp.id });
  const rohan = await user("rohan", "Rohan Pai", { payerSegment: "INTER_STATE", phone: "+91 00000 10421" });
  const clara = await user("clara", "Clara Fernandes", { payerSegment: "NRI", currency: "USD", country: "GB", phone: "+44 0000 208100" });
  const suresh = await user("suresh", "Col. (Retd.) Suresh Kamath", { payerSegment: "SELF_PAYING", phone: "+91 00000 11900" });
  const ananya = await user("ananya", "Ananya Reddy", { payerSegment: "SAME_CITY", phone: "+91 00000 30151" });
  const meeraU = await user("meera", "Meera Pai", { role: "PARENT", uiMode: "SENIOR", phone: "+91 00000 10422" });

  const consent = { emergencyConsentSigned: true, emergencyConsentAt: day(-60), is50PlusVerified: true };
  const meera = await db.parentProfile.create({
    data: {
      payerId: rohan.id, userId: meeraU.id, memberCardNumber: "P50-MNG-1042", fullName: "Meera Pai", relation: "Mother", age: 68, dob: new Date("1958-03-14"),
      city: "MNG_CENTRAL", address: "Kadri Temple Road, Kadri, Mangalore 575002", lat: 12.886, lng: 74.856, pinnedAt: day(-20), pinnedBy: "Rohan Pai", languages: "Konkani, Kannada, English", bloodGroup: "B+", phone: "+91 00000 10422",
      chronicConditions: "High blood pressure, Type 2 diabetes", allergies: "Penicillin", preferredHospital: "KMC Hospital Attavar",
      emergencyContactName: "Rohan Pai", emergencyContactPhone: "+91 00000 10421", emergencyConsentBy: "Meera Pai", voiceWellnessOptIn: true, voiceWellnessBy: "Meera Pai", voiceWellnessAt: day(-40), liveLocationBy: "Meera Pai", liveLocationAt: day(-40), ...consent,
    },
  });
  const joseph = await db.parentProfile.create({
    data: {
      payerId: clara.id, memberCardNumber: "P50-GOA-2081", fullName: "Joseph Fernandes", relation: "Father", age: 74, dob: new Date("1952-06-02"),
      city: "SOUTH_GOA_MARGAO", address: "Borda, Margao, Goa 403602", lat: 15.285, lng: 73.965, pinnedAt: day(-20), pinnedBy: "Clara Fernandes", languages: "Konkani, English", bloodGroup: "O+", phone: "+91 00000 20811",
      chronicConditions: "High blood pressure, knee arthritis", allergies: "None known", preferredHospital: "Manipal Hospital Goa",
      emergencyContactName: "Clara Fernandes", emergencyContactPhone: "+44 0000 208100", emergencyConsentBy: "Joseph Fernandes", ...consent,
    },
  });
  const maria = await db.parentProfile.create({
    data: {
      payerId: clara.id, memberCardNumber: "P50-GOA-2082", fullName: "Maria Fernandes", relation: "Mother", age: 70, dob: new Date("1956-09-08"),
      city: "SOUTH_GOA_MARGAO", address: "Borda, Margao, Goa 403602", lat: 15.285, lng: 73.965, pinnedAt: day(-20), pinnedBy: "Clara Fernandes", languages: "Konkani, English", bloodGroup: "A+", phone: "+91 00000 20812",
      chronicConditions: "Hypothyroid", allergies: "Sulfa drugs", preferredHospital: "Manipal Hospital Goa",
      emergencyContactName: "Clara Fernandes", emergencyContactPhone: "+44 0000 208100", liveLocationBy: "Maria Fernandes", liveLocationAt: day(-12), is50PlusVerified: true,
    },
  });
  const sureshP = await db.parentProfile.create({
    data: {
      payerId: suresh.id, memberCardNumber: "P50-UDP-1190", fullName: "Col. (Retd.) Suresh Kamath", relation: "Self", age: 66, dob: new Date("1960-01-26"),
      city: "UDUPI", address: "Ajjarkad, Udupi 576101", lat: 13.335, lng: 74.745, pinnedAt: day(-20), pinnedBy: "Col. (Retd.) Suresh Kamath", languages: "Konkani, Tulu, Kannada, English", bloodGroup: "AB+", phone: "+91 00000 11900",
      chronicConditions: "None", allergies: "None known", preferredHospital: "Kasturba Hospital, Manipal",
      emergencyContactName: "Lata Kamath", emergencyContactPhone: "+91 00000 11901", emergencyConsentBy: "Suresh Kamath", ...consent,
    },
  });
  const rao = await db.parentProfile.create({
    data: {
      payerId: ananya.id, memberCardNumber: "P50-HYD-3015", fullName: "Venkateshwar Rao", relation: "Father", age: 72, dob: new Date("1954-11-19"),
      city: "HYD_SECUNDERABAD", address: "West Marredpally, Secunderabad 500026", lat: 17.449, lng: 78.51, pinnedAt: day(-20), pinnedBy: "Ananya Reddy", languages: "Telugu, Hindi, English", bloodGroup: "O-", phone: "+91 00000 30152",
      chronicConditions: "Recovering from knee replacement, Type 2 diabetes", allergies: "Aspirin", preferredHospital: "KIMS Secunderabad",
      emergencyContactName: "Ananya Reddy", emergencyContactPhone: "+91 00000 30151", emergencyConsentBy: "Venkateshwar Rao", ...consent,
    },
  });

  await db.memberDoctor.createMany({ data: [{ parentId: meera.id, name: "Dr. Kamat", clinic: "KMC Hospital Attavar" }, { parentId: joseph.id, name: "Dr. Prabhu", clinic: "Manipal Hospital Goa" }] });

  // The first area. The home is a made-up address near Gachibowli stadium.
  await db.parentProfile.create({
    data: {
      payerId: ananya.id, memberCardNumber: "P50-HYD-3016", fullName: "Padma Reddy", relation: "Mother", age: 69, dob: new Date("1957-08-21"),
      city: "HYD_GACHIBOWLI", address: "Sample Residency, near the stadium, Gachibowli, Hyderabad 500032", lat: 17.4462, lng: 78.3478, pincode: "500032", pinnedAt: day(-20), pinnedBy: "Ananya Reddy", languages: "Telugu, English", bloodGroup: "B+", phone: "+91 00000 30153",
      chronicConditions: "High blood pressure", allergies: "None known", preferredHospital: "Continental Hospitals", insurer: "Sample Health Insurance", emergencyContactName: "Ananya Reddy", emergencyContactPhone: "+91 00000 30151", emergencyConsentBy: "Padma Reddy", ...consent,
    },
  });

  const companion = async (email: string, name: string, city: City, languages: string, qualification: string, visits: number, extra: object = {}) => {
    const u = await user(email, name, { role: "COMPANION", phone: `+91 00000 5${String(visits).padStart(4, "0")}` });
    return db.companionProfile.create({
      data: { userId: u.id, city, languages, qualification, completedVisits: visits, aadhaarVerified: true, policeVerified: true, credentialChecked: true, isActive: true, policeVerifiedAt: day(-120), ...extra },
    });
  };
  const savio = await companion("savio", "Savio D'Souza", "SOUTH_GOA_MARGAO", "Konkani, English, Hindi", "B.Sc Nursing", 142);
  await companion("anjali", "Anjali Naik", "NORTH_GOA_PANJIM_PORVORIM", "Konkani, Marathi, English", "General Nursing and Midwifery", 97, { tier: "LICENSED_NURSE" });
  const sharmila = await companion("sharmila", "Sharmila Shetty", "MNG_CENTRAL", "Tulu, Kannada, Konkani, English", "B.Sc Nursing, KMC Mangalore", 188);
  const nithin = await companion("nithin", "Nithin Lobo", "UDUPI", "Tulu, Kannada, Konkani, English", "B.Sc Nursing, Father Muller", 76);
  const lakshmi = await companion("lakshmi", "Lakshmi Prasanna", "HYD_SECUNDERABAD", "Telugu, Hindi, English", "Bachelor of Physiotherapy", 121, { tier: "LICENSED_NURSE" });
  await companion("imran", "Imran Khan", "HYD_GACHIBOWLI", "Telugu, Hindi, Urdu, English", "B.Sc Nursing", 109, { baseLat: 17.449, baseLng: 78.362 });
  const host = await companion("preethi", "Preethi Rego", "MNG_CENTRAL", "Tulu, Konkani, English", "Retired schoolteacher", 34, { tier: "CLUB_HOST" });
  // One applicant, so the vetting queue has something to review.
  await companion("applicant", "Deepa Salian", "MNG_CENTRAL", "Tulu, Kannada, English", "General Nursing and Midwifery", 0, { aadhaarVerified: true, policeVerified: false, credentialChecked: false, isActive: false, policeVerifiedAt: null });

  await db.subscription.createMany({
    data: [
      { payerId: rohan.id, planTier: "ESSENTIAL", currency: "INR", amount: 3499, creditsRemaining: 2, provider: "RAZORPAY", createdAt: day(-12), renewsAt: day(18) },
      { payerId: clara.id, planTier: "COMPLETE", currency: "USD", amount: 89, creditsRemaining: 6, provider: "STRIPE", createdAt: day(-13), renewsAt: day(17) },
      { payerId: suresh.id, planTier: "ESSENTIAL", currency: "INR", amount: 3499, creditsRemaining: 2, provider: "RAZORPAY", createdAt: day(-5), renewsAt: day(25) },
    ],
  });

  // Six bookings across the statuses.
  const past = await db.booking.create({
    data: {
      parentId: meera.id, payerId: rohan.id, companionId: sharmila.id, serviceType: "OPD_ESCORT", status: "REPORT_SENT", scheduledAt: day(-24), hospitalOrLocation: "KMC Hospital Attavar",
      specialNotes: "BP review with Dr. Kamat", priceAmount: 999, currency: "INR", paymentStatus: "PLAN_CREDIT", assignedAt: day(-26), enRouteAt: day(-24, "09:20"), checkInAt: day(-24, "09:55"), checkInLat: 12.8607, checkInLng: 74.8436, checkOutAt: day(-24, "12:40"), checklistJson: checklist("OPD_ESCORT", 6), createdAt: day(-27),
    },
  });
  const pastGoa = await db.booking.create({
    data: {
      parentId: joseph.id, payerId: clara.id, companionId: savio.id, serviceType: "OPD_ESCORT", status: "REPORT_SENT", scheduledAt: day(-9), hospitalOrLocation: "Manipal Hospital Goa",
      specialNotes: "Knee pain follow-up", priceAmount: 15, currency: "USD", paymentStatus: "PLAN_CREDIT", assignedAt: day(-11), enRouteAt: day(-9, "09:05"), checkInAt: day(-9, "09:50"), checkInLat: 15.4589, checkInLng: 73.8106, checkOutAt: day(-9, "13:10"), checklistJson: checklist("OPD_ESCORT", 6), createdAt: day(-12),
    },
  });
  const upcoming = await db.booking.create({
    data: {
      parentId: meera.id, payerId: rohan.id, companionId: sharmila.id, serviceType: "OPD_ESCORT", status: "ASSIGNED", scheduledAt: day(1), hospitalOrLocation: "KMC Hospital Attavar", doctorName: "Dr. Kamat", ride: "FAMILY", vehicle: "CAB",
      specialNotes: "Diabetes review. Carry the sugar diary.", priceAmount: 999, currency: "INR", paymentStatus: "PLAN_CREDIT", createdAt: day(-2), assignedAt: day(-1), checklistJson: checklist("OPD_ESCORT", 0),
    },
  });
  const live = await db.booking.create({
    data: {
      parentId: maria.id, payerId: clara.id, companionId: savio.id, serviceType: "DIAGNOSTICS_PHARMACY", status: "IN_PROGRESS", scheduledAt: new Date(Date.now() - 40 * 60_000), hospitalOrLocation: "Home, Borda, Margao",
      specialNotes: "Thyroid panel. Fasting sample.", priceAmount: 8, currency: "USD", paymentStatus: "PLAN_CREDIT", createdAt: day(-2), assignedAt: day(-1), enRouteAt: new Date(Date.now() - 70 * 60_000), checkInAt: new Date(Date.now() - 38 * 60_000), checkInLat: 15.2832, checkInLng: 73.9862, liveLat: 15.2836, liveLng: 73.9868, liveAccuracy: 20, liveAt: new Date(), checklistJson: checklist("DIAGNOSTICS_PHARMACY", 2), durationMin: service("DIAGNOSTICS_PHARMACY").minutes,
    },
  });
  await db.booking.create({
    data: {
      parentId: rao.id, payerId: ananya.id, serviceType: "OPD_ESCORT", status: "PENDING", scheduledAt: day(2, "11:00"), hospitalOrLocation: "KIMS Secunderabad",
      specialNotes: "Post-surgery knee check. Needs a wheelchair at the entrance.", priceAmount: 999, currency: "INR", paymentStatus: "PAID", checklistJson: checklist("OPD_ESCORT", 0),
    },
  });
  const errand = await db.booking.create({
    data: {
      parentId: sureshP.id, payerId: suresh.id, companionId: nithin.id, serviceType: "LIFE_ADMIN_ERRAND", status: "COMPLETED", scheduledAt: day(-1, "11:00"), hospitalOrLocation: "Canara Bank, Udupi",
      specialNotes: "Jeevan Pramaan certificate", priceAmount: 699, currency: "INR", paymentStatus: "PLAN_CREDIT", createdAt: day(-4), assignedAt: day(-3), enRouteAt: day(-1, "10:30"), checkInAt: day(-1, "11:00"), checkOutAt: day(-1, "12:15"), checklistJson: checklist("LIFE_ADMIN_ERRAND", 4), durationMin: service("LIFE_ADMIN_ERRAND").minutes,
    },
  });

  const r1 = await db.visitReport.create({
    data: {
      bookingId: past.id, languageDetected: "English", engine: "sample", publishedToFamilyAt: day(-24, "13:05"), nextFollowUpDate: day(4),
      rawNotes: "Dr. Kamat checked BP, 148/92. Telmisartan increased from 40 mg to 80 mg, morning. Metformin 500 mg continue morning and evening. Sugar 142 fasting. Come back in 4 weeks with sugar diary.",
      aiSummaryEn: "Meera saw Dr. Kamat at KMC Hospital Attavar. Her blood pressure was 148/92, a little above target, so Dr. Kamat raised her Telmisartan from 40 mg to 80 mg, once each morning. Metformin 500 mg stays the same, morning and evening. Fasting sugar was 142. She should return in four weeks and bring her sugar diary.",
      extractedVitalsJson: JSON.stringify({ systolic: 148, diastolic: 92, bloodSugar: 142, pulse: 78 }),
      extractedMedsJson: JSON.stringify([
        { name: "Telmisartan", dosage: "80 mg", slots: ["MORNING"], change: "CHANGED", note: "Raised from 40 mg to 80 mg" },
        { name: "Metformin", dosage: "500 mg", slots: ["MORNING", "EVENING"], change: "CONTINUED", note: "" },
      ]),
      redFlagsJson: JSON.stringify(["BP 148/92 is above target. Watch for dizziness on the higher dose."]),
    },
  });
  const r2 = await db.visitReport.create({
    data: {
      bookingId: pastGoa.id, languageDetected: "Konkani", engine: "sample", publishedToFamilyAt: day(-9, "13:45"), nextFollowUpDate: day(21),
      rawNotes: "Doctoran dimbyechi tapasni keli. BP 132/84. Paracetamol 650 mg fokot dukhta tednaach. Physio soptakant don paut.",
      aiSummaryEn: "Joseph saw Dr. Prabhu at Manipal Hospital Goa about his knee. Blood pressure was good at 132/84. Dr. Prabhu advised physiotherapy twice a week and Paracetamol 650 mg only when the knee hurts. Amlodipine 5 mg continues every morning. Next review in 30 days.",
      extractedVitalsJson: JSON.stringify({ systolic: 132, diastolic: 84, pulse: 72 }),
      extractedMedsJson: JSON.stringify([
        { name: "Paracetamol", dosage: "650 mg", slots: ["AFTERNOON"], change: "NEW", note: "Only when the knee hurts" },
        { name: "Amlodipine", dosage: "5 mg", slots: ["MORNING"], change: "CONTINUED", note: "" },
      ]),
      redFlagsJson: "[]",
    },
  });

  const med = (parentId: string, name: string, dosage: string, scheduleSlot: MedSlot, daysSupplyLeft: number, extra: object = {}) =>
    ({ parentId, name, dosage, scheduleSlot, daysSupplyLeft, ...extra });
  await db.medication.createMany({
    data: [
      med(meera.id, "Telmisartan", "80 mg", "MORNING", 6, { instructions: "After breakfast", isRecentlyChanged: true, changeNote: "Raised from 40 mg to 80 mg by Dr. Kamat", sourceReportId: r1.id }),
      med(meera.id, "Metformin", "500 mg", "MORNING", 18, { instructions: "With breakfast", sourceReportId: r1.id }),
      med(meera.id, "Calcium + D3", "1 tablet", "AFTERNOON", 24, { instructions: "After lunch" }),
      med(meera.id, "Metformin", "500 mg", "EVENING", 18, { instructions: "With dinner", sourceReportId: r1.id }),
      med(joseph.id, "Amlodipine", "5 mg", "MORNING", 20, { instructions: "After breakfast", sourceReportId: r2.id }),
      med(joseph.id, "Paracetamol", "650 mg", "AFTERNOON", 12, { instructions: "Only when the knee hurts", isRecentlyChanged: true, changeNote: "New from Dr. Prabhu", sourceReportId: r2.id }),
      med(maria.id, "Thyroxine", "50 mcg", "MORNING", 4, { instructions: "Empty stomach, 30 minutes before tea" }),
      med(sureshP.id, "Vitamin D3", "60,000 IU weekly", "MORNING", 30),
      med(rao.id, "Metformin", "500 mg", "MORNING", 15, { instructions: "With breakfast" }),
      med(rao.id, "Pantoprazole", "40 mg", "MORNING", 9, { instructions: "Before breakfast" }),
      med(rao.id, "Metformin", "500 mg", "EVENING", 15, { instructions: "With dinner" }),
    ],
  });

  const bp: [number, number, number, number][] = [[-56, 138, 86, 128], [-49, 140, 88, 134], [-42, 144, 90, 139], [-35, 146, 90, 145], [-24, 148, 92, 142], [-17, 140, 88, 136], [-10, 134, 84, 130], [-3, 130, 82, 126]];
  await db.vitalLog.createMany({
    data: [
      ...bp.map(([d, systolic, diastolic, bloodSugar]) => ({ parentId: meera.id, systolic, diastolic, bloodSugar, pulse: 76, recordedAt: day(d, "09:00"), source: d === -24 ? "VISIT" : "MANUAL" })),
      ...[-30, -23, -16, -9, -2].map((d, i) => ({ parentId: joseph.id, systolic: [138, 136, 135, 132, 130][i], diastolic: [88, 86, 86, 84, 82][i], pulse: 72, recordedAt: day(d, "09:00"), source: d === -9 ? "VISIT" : "MANUAL" })),
      ...[-21, -14, -7, -1].map((d, i) => ({ parentId: rao.id, systolic: [134, 132, 130, 128][i], diastolic: [84, 82, 82, 80][i], bloodSugar: [168, 156, 149, 141][i], recordedAt: day(d, "09:00"), source: "MANUAL" })),
    ],
  });

  const added = { inEmergency: true, addedById: rohan.id, addedByName: rohan.name, createdAt: day(-50) };
  await db.emergencyVaultDoc.createMany({
    data: [
      { parentId: meera.id, docType: "INSURANCE", title: "Star Health senior citizen policy", providerOrPolicyNo: "SAMPLE-POLICY-0000", notes: "Sample record. Cover ₹5 lakh, room rent limit 1%.", expiresOn: istDate(day(25)), ...added },
      { parentId: meera.id, docType: "HOSPITAL_LIST", title: "Cashless hospitals near home", notes: "KMC Hospital Attavar\nFather Muller Medical College Hospital\nCheck the insurer's current list before admission.", ...added },
      { parentId: meera.id, docType: "CONSENT", title: "Hospital admission consent", providerOrPolicyNo: "Signed by Meera Pai", notes: "Allows the companion to help with admission forms and contact Rohan. Treatment decisions stay with Meera and her family.", ...added },
    ],
  });
  for (const d of await db.emergencyVaultDoc.findMany()) await db.docEvent.create({ data: { docId: d.id, parentId: d.parentId, title: d.title, action: "ADDED", byName: rohan.name, createdAt: d.createdAt } });

  await db.communityEvent.createMany({
    data: [
      { city: "NORTH_GOA_PANJIM_PORVORIM", title: "Miramar morning walk", category: "Walk", eventDate: day(3, "06:45"), location: "Miramar Circle, Panjim", rsvpCount: 14, description: "An easy 2 km on the beach road, then tea. Pick-up from Margao if you ask a day ahead." },
      { city: "MNG_CENTRAL", title: "Kadri Park coffee club", category: "Coffee", eventDate: day(4, "17:00"), location: "Kadri Park main gate, Mangalore", rsvpCount: 11, description: "Filter coffee and conversation. This week: how to spot a fake police call." },
      { city: "HYD_GACHIBOWLI", title: "KBR Park walk", category: "Walk", eventDate: day(5, "06:30"), location: "KBR Park gate 1, Jubilee Hills", rsvpCount: 19, description: "Two groups, slow and slower. A physiotherapist walks with us." },
    ],
  });

  // A full event with someone waiting, so the waiting list has something to show.
  await db.communityEvent.create({
    data: {
      city: "MNG_CENTRAL", title: "Panambur beach sunrise", category: "Walk", eventDate: day(6, "06:15"), location: "Panambur beach entrance, Mangalore", maxCapacity: 12, rsvpCount: 12, hostId: host.id, description: "A slow walk on firm sand, then idlis. Chairs for anyone who would rather sit.",
      rsvps: { create: [{ userId: meeraU.id, createdAt: day(-4) }, { userId: suresh.id, status: "WAITLIST", createdAt: day(-2) }] },
    },
  });

  await db.hospitalReferral.create({
    data: { hospitalName: "KMC Hospital Attavar", city: "MNG_CENTRAL", patientName: "Ganesh Bhat", patientAge: 71, familyContact: "Priya Bhat", familyPhone: "+91 00000 77001", dischargeDate: day(2), diagnosis: "Stroke recovery, left-side weakness", careNeeded: "Day nurse for two weeks, physio three times a week, one follow-up escort", packDays: 30 },
  });
  await db.scamCheckRequest.create({
    data: {
      parentId: meera.id, submittedText: "Your Aadhaar parcel is seized. Join Skype video call with CBI officer immediately or you will be arrested.", callerNumber: "+91 00000 99999", aiRiskLevel: "HIGH", createdAt: day(-2, "15:20"),
      aiExplanation: "This matches the \"digital arrest\" scam. No Indian police force, CBI or court arrests anyone on a video call, and Aadhaar has nothing to do with parcels. Hang up, do not pay, and call 1930.",
    },
  });

  // Three real reviews. Every companion rating is recounted from these, so nobody has a made-up score.
  await db.visitReview.createMany({
    data: [
      { bookingId: past.id, parentId: meera.id, companionId: sharmila.id, reviewerRole: "PAYER", punctuality: 5, empathy: 5, navigation: 5, reportClarity: 5, communication: 4, overallRating: 4.8, commentText: "Sharmila spoke Konkani with Amma the whole way and explained the new tablet twice. I could finally stop worrying at work.", createdAt: day(-23, "19:30") },
      { bookingId: pastGoa.id, parentId: joseph.id, companionId: savio.id, reviewerRole: "PAYER", punctuality: 4, empathy: 5, navigation: 5, reportClarity: 5, communication: 5, overallRating: 4.8, commentText: "Clear notes, and he waited until Dad had eaten.", createdAt: day(-8, "20:10") },
      { bookingId: errand.id, parentId: sureshP.id, companionId: nithin.id, reviewerRole: "PAYER", punctuality: 2, empathy: 4, navigation: 3, reportClarity: 3, communication: 2, overallRating: 2.8, commentText: "Polite, but he came 40 minutes late and did not call.", requiresOpsFollowUp: true, createdAt: day(-1, "17:00") },
    ],
  });
  for (const c of [sharmila, savio, nithin]) {
    const scores = (await db.visitReview.findMany({ where: { companionId: c.id } })).map((r) => r.overallRating!);
    await db.companionProfile.update({ where: { id: c.id }, data: { rating: meanRating(scores), reviewCount: scores.length } });
  }
  await db.companionPreference.create({ data: { parentId: meera.id, companionId: sharmila.id, preference: "FAVORITE" } });

  await db.memoryPostcard.create({
    data: {
      parentId: joseph.id, promptText: "Monsoons in Margao, 1978", language: "English", createdAt: day(-5, "17:20"),
      transcriptOriginal: "In seventy eight the rain did not stop for eleven days. The lane outside became a river, and your grandfather floated the bread basket to the neighbours on a tin tub. We ate fish curry by lamp light, and nobody complained.",
      transcriptEn: "In seventy eight the rain did not stop for eleven days. The lane outside became a river, and your grandfather floated the bread basket to the neighbours on a tin tub. We ate fish curry by lamp light, and nobody complained.",
      replies: { create: { fromName: "Clara Fernandes", text: "Dad, you never told me about the tin tub! Tell me about the lamps next.", createdAt: day(-4, "21:05") } },
    },
  });
  await db.memoryPostcard.create({
    data: {
      parentId: meera.id, promptText: "What did your mother cook on festival mornings?", language: "Hindi", createdAt: day(-3, "16:40"), speechRateWpm: 101, avgPauseSec: 0.71,
      transcriptOriginal: "गणेश चतुर्थी की सुबह आई पातोळ्यो बनाती थी। हल्दी के पत्तों की खुशबू पूरे घर में भर जाती थी, और हम भाई-बहन रसोई के बाहर लाइन लगाकर बैठते थे।",
      transcriptEn: "On the morning of Ganesh Chaturthi, Aai used to make patolyo. The smell of turmeric leaves filled the whole house, and we brothers and sisters sat in a line outside the kitchen.",
      replies: { create: { fromName: "Rohan Pai", text: "Amma, I can smell it from here. Please teach me on Sunday.", createdAt: day(-2, "20:15") } },
    },
  });

  // Four weeks of speaking pace for a member who opted in: ordinary ups and downs, no shift.
  const pace: [number, number, number][] = [[-28, 108, 0.62], [-25, 104, 0.66], [-22, 110, 0.6], [-19, 103, 0.67], [-16, 107, 0.63], [-13, 105, 0.65], [-10, 102, 0.69], [-7, 106, 0.64], [-5, 104, 0.67], [-3, 101, 0.71]];
  await db.voiceWellnessLog.createMany({
    data: pace.map(([d, speechRateWpm, avgPauseSec], i) => ({ parentId: meera.id, speechRateWpm, avgPauseSec, lexicalScore: 0.72, sessionSec: 45, source: i % 2 ? "YAADEIN" : "HELPER", recordedAt: day(d, "16:40") })),
  });

  // Chai: a two-week habit for three members. Today Joseph and Venkateshwar have checked in, and Meera has not yet.
  const chai = (parentId: string, days: number[], moodNote?: string) =>
    days.map((d) => ({ parentId, dateKey: istDate(day(d)), checkedInAt: new Date(Math.min(day(d, "07:40").getTime(), Date.now())), moodNote: d === 0 ? moodNote : undefined }));
  const week = [-7, -6, -5, -4, -3, -2, -1];
  await db.chaiCheckIn.createMany({ data: [...chai(meera.id, week), ...chai(joseph.id, [...week, 0], "Slept well"), ...chai(rao.id, [...week, 0], "Knee is better today")] });

  await db.notificationLog.createMany({
    data: [
      { userId: rohan.id, parentId: meera.id, bookingId: past.id, recipient: rohan.phone!, body: "Meera's visit report is ready. BP 148/92. Telmisartan raised to 80 mg. Next visit in 4 weeks.", createdAt: day(-24, "13:05") },
      { userId: rohan.id, parentId: meera.id, bookingId: upcoming.id, recipient: rohan.phone!, body: "Sharmila Shetty (B.Sc Nursing, KMC Mangalore) will be with Meera tomorrow at 10:00 AM. Aadhaar and police checks are done.", createdAt: day(-1, "18:10") },
      { userId: clara.id, parentId: joseph.id, bookingId: pastGoa.id, recipient: clara.phone!, body: "Joseph's visit report is ready. BP 132/84. Physio twice a week for the knee.", createdAt: day(-9, "13:45") },
      { userId: clara.id, parentId: maria.id, bookingId: live.id, recipient: clara.phone!, body: "Savio D'Souza has checked in with Maria at home for the thyroid test.", createdAt: new Date(Date.now() - 38 * 60_000) },
      { userId: ananya.id, parentId: rao.id, recipient: ananya.phone!, body: "Booked: Accompanied doctor visit for Venkateshwar Rao at KIMS Secunderabad. We are choosing a companion.", createdAt: day(-1, "20:00") },
    ],
  });
  await seedCircle(db);
  console.log(`Seeded demo families. Benefit code: ${corp.benefitCode}. Password for every demo login: demo1234`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
