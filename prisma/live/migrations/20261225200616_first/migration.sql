-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PAYER', 'PARENT', 'COMPANION', 'ADMIN', 'HOSPITAL_DESK', 'HR_ADMIN');

-- CreateEnum
CREATE TYPE "UiMode" AS ENUM ('FAMILY', 'SENIOR');

-- CreateEnum
CREATE TYPE "PayerSegment" AS ENUM ('INTER_STATE', 'NRI', 'SAME_CITY', 'SELF_PAYING', 'CORPORATE_B2B', 'HOSPITAL_REFERRAL');

-- CreateEnum
CREATE TYPE "City" AS ENUM ('HYD_GACHIBOWLI', 'HYD_KONDAPUR', 'MNG_CENTRAL', 'MNG_BC_ROAD', 'NORTH_GOA_PANJIM_PORVORIM', 'NORTH_GOA_MAPUSA', 'HYD_SECUNDERABAD', 'UDUPI', 'SOUTH_GOA_MARGAO');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('UPI', 'CARD', 'NETBANKING', 'WALLET');

-- CreateEnum
CREATE TYPE "CompanionTier" AS ENUM ('CLUB_HOST', 'CARE_COMPANION', 'LICENSED_NURSE');

-- CreateEnum
CREATE TYPE "CancellationReason" AS ENUM ('USER_EARLY', 'USER_LATE', 'USER_LAST_MIN', 'MEDICAL_EMERGENCY_WAIVER', 'COMPANION_NO_SHOW', 'PARENT_REFUSED_AT_DOOR', 'WEATHER_CLUB_CANCEL');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS', 'COMPLETED', 'REPORT_SENT', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('OPD_ESCORT', 'DIAGNOSTICS_PHARMACY', 'EMERGENCY_SUPPORT', 'CYBER_SCAM_SHIELD', 'LIFE_ADMIN_ERRAND', 'SOCIAL_MOBILITY', 'HOME_ATTENDANT', 'HOME_NURSING_PHYSIO');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('ESSENTIAL', 'COMPLETE', 'RECOVERY_30');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAY_LATER', 'PAY_LATER_INVOICE', 'PAID', 'PLAN_CREDIT', 'NOT_REQUIRED', 'REFUND_DUE', 'REFUNDED');

-- CreateEnum
CREATE TYPE "MedSlot" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('NEW', 'CONTACTED', 'ACTIVATED', 'DECLINED');

-- CreateEnum
CREATE TYPE "CompanionMatchPref" AS ENUM ('NEUTRAL', 'FAVORITE', 'DO_NOT_MATCH');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'PAYER',
    "uiMode" "UiMode" NOT NULL DEFAULT 'FAMILY',
    "passwordHash" TEXT NOT NULL,
    "payerSegment" "PayerSegment",
    "country" TEXT NOT NULL DEFAULT 'IN',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "corporateAccountId" TEXT,
    "goodwillCredit" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentProfile" (
    "id" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "userId" TEXT,
    "memberCardNumber" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "relation" TEXT NOT NULL DEFAULT 'Parent',
    "age" INTEGER NOT NULL,
    "dob" TIMESTAMP(3),
    "is50PlusVerified" BOOLEAN NOT NULL DEFAULT false,
    "phone" TEXT,
    "city" "City" NOT NULL,
    "address" TEXT NOT NULL,
    "languages" TEXT NOT NULL,
    "bloodGroup" TEXT,
    "chronicConditions" TEXT,
    "allergies" TEXT,
    "preferredHospital" TEXT,
    "emergencyContactName" TEXT,
    "emergencyContactPhone" TEXT,
    "emergencyConsentSigned" BOOLEAN NOT NULL DEFAULT false,
    "emergencyConsentAt" TIMESTAMP(3),
    "emergencyConsentBy" TEXT,
    "voiceWellnessOptIn" BOOLEAN NOT NULL DEFAULT false,
    "voiceWellnessBy" TEXT,
    "voiceWellnessAt" TIMESTAMP(3),
    "liveLocationBy" TEXT,
    "liveLocationAt" TIMESTAMP(3),
    "medAlertsAt" TIMESTAMP(3),
    "careManagerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanionProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "city" "City" NOT NULL,
    "languages" TEXT NOT NULL,
    "qualification" TEXT NOT NULL,
    "aadhaarVerified" BOOLEAN NOT NULL DEFAULT false,
    "policeVerified" BOOLEAN NOT NULL DEFAULT false,
    "policeVerifiedAt" TIMESTAMP(3),
    "credentialChecked" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "completedVisits" INTEGER NOT NULL DEFAULT 0,
    "tier" "CompanionTier" NOT NULL DEFAULT 'CARE_COMPANION',
    "penaltyFlags" INTEGER NOT NULL DEFAULT 0,
    "takingJobs" BOOLEAN NOT NULL DEFAULT true,
    "scheduleVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanionProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "planTier" "PlanTier" NOT NULL,
    "currency" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "creditsRemaining" DOUBLE PRECISION NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "provider" TEXT NOT NULL,
    "renewsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "companionId" TEXT,
    "serviceType" "ServiceType" NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "hospitalOrLocation" TEXT NOT NULL,
    "specialNotes" TEXT,
    "bookedViaAgent" BOOLEAN NOT NULL DEFAULT false,
    "priceAmount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "benefitCode" TEXT,
    "assignedAt" TIMESTAMP(3),
    "enRouteAt" TIMESTAMP(3),
    "arrivedAt" TIMESTAMP(3),
    "checkInAt" TIMESTAMP(3),
    "checkInLat" DOUBLE PRECISION,
    "checkInLng" DOUBLE PRECISION,
    "checkOutAt" TIMESTAMP(3),
    "checklistJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMin" INTEGER NOT NULL DEFAULT 180,
    "rescheduledCount" INTEGER NOT NULL DEFAULT 0,
    "goodwillUsed" INTEGER NOT NULL DEFAULT 0,
    "cancellationReason" "CancellationReason",
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "feeAmount" INTEGER NOT NULL DEFAULT 0,
    "refundAmount" INTEGER NOT NULL DEFAULT 0,
    "overtimeStatus" TEXT,
    "overtimeHours" INTEGER NOT NULL DEFAULT 0,
    "addOnAmount" INTEGER NOT NULL DEFAULT 0,
    "addOnPaid" INTEGER NOT NULL DEFAULT 0,
    "backupDueAt" TIMESTAMP(3),
    "refusedAt" TIMESTAMP(3),
    "escalatedAt" TIMESTAMP(3),
    "liveLat" DOUBLE PRECISION,
    "liveLng" DOUBLE PRECISION,
    "liveAccuracy" DOUBLE PRECISION,
    "liveAt" TIMESTAMP(3),

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "bookingId" TEXT,
    "planTier" "PlanTier",
    "provider" TEXT NOT NULL,
    "isSandbox" BOOLEAN NOT NULL DEFAULT true,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "method" "PaymentMethod",
    "providerRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitReport" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "rawNotes" TEXT NOT NULL,
    "languageDetected" TEXT NOT NULL,
    "prescriptionImageUrl" TEXT,
    "aiSummaryEn" TEXT NOT NULL,
    "extractedVitalsJson" TEXT NOT NULL DEFAULT '{}',
    "extractedMedsJson" TEXT NOT NULL DEFAULT '[]',
    "redFlagsJson" TEXT NOT NULL DEFAULT '[]',
    "nextFollowUpDate" TIMESTAMP(3),
    "engine" TEXT NOT NULL DEFAULT 'local',
    "publishedToFamilyAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "instructions" TEXT,
    "scheduleSlot" "MedSlot" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isRecentlyChanged" BOOLEAN NOT NULL DEFAULT false,
    "changeNote" TEXT,
    "takenToday" BOOLEAN NOT NULL DEFAULT false,
    "takenOn" TEXT,
    "daysSupplyLeft" INTEGER NOT NULL DEFAULT 30,
    "supplyAsOf" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceReportId" TEXT,

    CONSTRAINT "Medication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VitalLog" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "systolic" INTEGER,
    "diastolic" INTEGER,
    "bloodSugar" INTEGER,
    "pulse" INTEGER,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',

    CONSTRAINT "VitalLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmergencyVaultDoc" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "providerOrPolicyNo" TEXT,
    "fileUrl" TEXT,
    "notes" TEXT,
    "inEmergency" BOOLEAN NOT NULL DEFAULT false,
    "expiresOn" TEXT,
    "addedById" TEXT,
    "addedByName" TEXT,
    "addedVia" TEXT NOT NULL DEFAULT 'APP',
    "needsCheck" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmergencyVaultDoc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocEvent" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "docId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "byName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommunityEvent" (
    "id" TEXT NOT NULL,
    "city" "City" NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL,
    "rsvpCount" INTEGER NOT NULL DEFAULT 0,
    "maxCapacity" INTEGER,
    "hostId" TEXT,
    "cancellationReason" "CancellationReason",
    "weatherNote" TEXT,

    CONSTRAINT "CommunityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventRsvp" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GOING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventRsvp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentConversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "pendingJson" TEXT,
    "stateJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "toolCallsJson" TEXT,
    "toolResultJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScamCheckRequest" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "submittedText" TEXT NOT NULL,
    "callerNumber" TEXT,
    "aiRiskLevel" "RiskLevel" NOT NULL,
    "aiExplanation" TEXT NOT NULL,
    "humanVerdictNote" TEXT,
    "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScamCheckRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SosAlert" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "triggeredBy" TEXT NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SosAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorporateAccount" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "benefitCode" TEXT NOT NULL,
    "discountPercent" INTEGER NOT NULL DEFAULT 25,
    "seatsTotal" INTEGER NOT NULL,
    "seatsUsed" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorporateAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HospitalReferral" (
    "id" TEXT NOT NULL,
    "hospitalName" TEXT NOT NULL,
    "city" "City" NOT NULL,
    "patientName" TEXT NOT NULL,
    "patientAge" INTEGER NOT NULL,
    "familyContact" TEXT NOT NULL,
    "familyPhone" TEXT NOT NULL,
    "dischargeDate" TIMESTAMP(3) NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "careNeeded" TEXT NOT NULL,
    "packDays" INTEGER NOT NULL DEFAULT 30,
    "status" "ReferralStatus" NOT NULL DEFAULT 'NEW',
    "createdParentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HospitalReferral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "parentId" TEXT,
    "bookingId" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "recipient" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SIMULATED',
    "providerId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "city" TEXT,
    "languages" TEXT,
    "message" TEXT NOT NULL,
    "cvUrl" TEXT,
    "answeredAt" TIMESTAMP(3),
    "answeredBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerInquiry" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "organisation" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "city" TEXT,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitReview" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "reviewerRole" "Role" NOT NULL,
    "overallRating" DOUBLE PRECISION,
    "punctuality" INTEGER,
    "empathy" INTEGER,
    "navigation" INTEGER,
    "reportClarity" INTEGER,
    "communication" INTEGER,
    "parentSentiment" TEXT,
    "commentText" TEXT,
    "voiceNoteUrl" TEXT,
    "companionSafetyNote" TEXT,
    "requiresOpsFollowUp" BOOLEAN NOT NULL DEFAULT false,
    "opsResolvedAt" TIMESTAMP(3),
    "opsNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanionPreference" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "preference" "CompanionMatchPref" NOT NULL DEFAULT 'NEUTRAL',
    "privateReason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanionPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemoryPostcard" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "promptText" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "audioUrl" TEXT,
    "transcriptOriginal" TEXT NOT NULL,
    "transcriptEn" TEXT,
    "photoUrl" TEXT,
    "speechRateWpm" DOUBLE PRECISION,
    "avgPauseSec" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemoryPostcard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoiceReply" (
    "id" TEXT NOT NULL,
    "postcardId" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "audioUrl" TEXT,
    "text" TEXT,
    "heardAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoiceReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChaiCheckIn" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "checkedInAt" TIMESTAMP(3),
    "moodNote" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DONE',
    "opsNote" TEXT,

    CONSTRAINT "ChaiCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoiceWellnessLog" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "speechRateWpm" DOUBLE PRECISION NOT NULL,
    "avgPauseSec" DOUBLE PRECISION NOT NULL,
    "lexicalScore" DOUBLE PRECISION,
    "sessionSec" DOUBLE PRECISION,
    "baselineDeltaPct" DOUBLE PRECISION,
    "source" TEXT NOT NULL DEFAULT 'YAADEIN',
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoiceWellnessLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingEvent" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "companionId" TEXT,
    "kind" TEXT NOT NULL,
    "byName" TEXT NOT NULL,
    "note" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "photoUrl" TEXT,
    "payoutInr" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChaiEscalation" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChaiEscalation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "code" TEXT,
    "codeExpiresAt" TIMESTAMP(3),
    "phone" TEXT,
    "linkedAt" TIMESTAMP(3),
    "lastInboundAt" TIMESTAMP(3),
    "pendingJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappMessage" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "outcome" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedProposal" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "docId" TEXT,
    "name" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "slotsJson" TEXT NOT NULL DEFAULT '[]',
    "change" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyLink" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "codeHash" TEXT,
    "codeExpires" TIMESTAMP(3),
    "seeVisits" BOOLEAN NOT NULL DEFAULT true,
    "seeHealth" BOOLEAN NOT NULL DEFAULT false,
    "seeDocuments" BOOLEAN NOT NULL DEFAULT false,
    "seeSpending" BOOLEAN NOT NULL DEFAULT false,
    "getAlerts" BOOLEAN NOT NULL DEFAULT false,
    "invitedBy" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamilyLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyTask" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dueOn" TEXT,
    "who" TEXT,
    "addedBy" TEXT NOT NULL,
    "doneAt" TIMESTAMP(3),
    "doneBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamilyTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedReminder" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "slot" "MedSlot" NOT NULL,
    "step" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitExpense" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "amountInr" INTEGER NOT NULL,
    "receiptUrl" TEXT,
    "addedBy" TEXT NOT NULL,
    "paidBackAt" TIMESTAMP(3),
    "paidBackBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareMessage" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "fromTeam" BOOLEAN NOT NULL DEFAULT false,
    "text" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CareMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobOffer" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "forTime" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobOffer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "ParentProfile_userId_key" ON "ParentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentProfile_memberCardNumber_key" ON "ParentProfile"("memberCardNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CompanionProfile_userId_key" ON "CompanionProfile"("userId");

-- CreateIndex
CREATE INDEX "Booking_status_scheduledAt_idx" ON "Booking"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "VisitReport_bookingId_key" ON "VisitReport"("bookingId");

-- CreateIndex
CREATE INDEX "Medication_parentId_isActive_idx" ON "Medication"("parentId", "isActive");

-- CreateIndex
CREATE INDEX "VitalLog_parentId_recordedAt_idx" ON "VitalLog"("parentId", "recordedAt");

-- CreateIndex
CREATE INDEX "EmergencyVaultDoc_parentId_docType_idx" ON "EmergencyVaultDoc"("parentId", "docType");

-- CreateIndex
CREATE INDEX "DocEvent_parentId_createdAt_idx" ON "DocEvent"("parentId", "createdAt");

-- CreateIndex
CREATE INDEX "DocEvent_docId_action_idx" ON "DocEvent"("docId", "action");

-- CreateIndex
CREATE INDEX "EventRsvp_eventId_status_createdAt_idx" ON "EventRsvp"("eventId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EventRsvp_eventId_userId_key" ON "EventRsvp"("eventId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "CorporateAccount_benefitCode_key" ON "CorporateAccount"("benefitCode");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_providerId_key" ON "NotificationLog"("providerId");

-- CreateIndex
CREATE INDEX "NotificationLog_userId_createdAt_idx" ON "NotificationLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Enquiry_answeredAt_createdAt_idx" ON "Enquiry"("answeredAt", "createdAt");

-- CreateIndex
CREATE INDEX "VisitReview_companionId_createdAt_idx" ON "VisitReview"("companionId", "createdAt");

-- CreateIndex
CREATE INDEX "VisitReview_requiresOpsFollowUp_opsResolvedAt_idx" ON "VisitReview"("requiresOpsFollowUp", "opsResolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "VisitReview_bookingId_reviewerRole_key" ON "VisitReview"("bookingId", "reviewerRole");

-- CreateIndex
CREATE UNIQUE INDEX "CompanionPreference_parentId_companionId_key" ON "CompanionPreference"("parentId", "companionId");

-- CreateIndex
CREATE INDEX "MemoryPostcard_parentId_createdAt_idx" ON "MemoryPostcard"("parentId", "createdAt");

-- CreateIndex
CREATE INDEX "VoiceReply_postcardId_idx" ON "VoiceReply"("postcardId");

-- CreateIndex
CREATE INDEX "ChaiCheckIn_dateKey_status_idx" ON "ChaiCheckIn"("dateKey", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ChaiCheckIn_parentId_dateKey_key" ON "ChaiCheckIn"("parentId", "dateKey");

-- CreateIndex
CREATE INDEX "VoiceWellnessLog_parentId_recordedAt_idx" ON "VoiceWellnessLog"("parentId", "recordedAt");

-- CreateIndex
CREATE INDEX "BookingEvent_bookingId_createdAt_idx" ON "BookingEvent"("bookingId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingEvent_companionId_createdAt_idx" ON "BookingEvent"("companionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChaiEscalation_parentId_dateKey_step_key" ON "ChaiEscalation"("parentId", "dateKey", "step");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappLink_code_key" ON "WhatsappLink"("code");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappLink_phone_key" ON "WhatsappLink"("phone");

-- CreateIndex
CREATE INDEX "WhatsappLink_userId_idx" ON "WhatsappLink"("userId");

-- CreateIndex
CREATE INDEX "MedProposal_parentId_status_idx" ON "MedProposal"("parentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyLink_codeHash_key" ON "FamilyLink"("codeHash");

-- CreateIndex
CREATE INDEX "FamilyLink_userId_idx" ON "FamilyLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyLink_parentId_userId_key" ON "FamilyLink"("parentId", "userId");

-- CreateIndex
CREATE INDEX "FamilyTask_parentId_doneAt_idx" ON "FamilyTask"("parentId", "doneAt");

-- CreateIndex
CREATE UNIQUE INDEX "MedReminder_parentId_dateKey_slot_step_key" ON "MedReminder"("parentId", "dateKey", "slot", "step");

-- CreateIndex
CREATE INDEX "VisitExpense_parentId_createdAt_idx" ON "VisitExpense"("parentId", "createdAt");

-- CreateIndex
CREATE INDEX "VisitExpense_bookingId_idx" ON "VisitExpense"("bookingId");

-- CreateIndex
CREATE INDEX "CareMessage_parentId_createdAt_idx" ON "CareMessage"("parentId", "createdAt");

-- CreateIndex
CREATE INDEX "JobOffer_companionId_status_idx" ON "JobOffer"("companionId", "status");

-- CreateIndex
CREATE INDEX "JobOffer_status_expiresAt_idx" ON "JobOffer"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobOffer_bookingId_companionId_forTime_key" ON "JobOffer"("bookingId", "companionId", "forTime");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_corporateAccountId_fkey" FOREIGN KEY ("corporateAccountId") REFERENCES "CorporateAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentProfile" ADD CONSTRAINT "ParentProfile_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentProfile" ADD CONSTRAINT "ParentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentProfile" ADD CONSTRAINT "ParentProfile_careManagerId_fkey" FOREIGN KEY ("careManagerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanionProfile" ADD CONSTRAINT "CompanionProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitReport" ADD CONSTRAINT "VisitReport_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_sourceReportId_fkey" FOREIGN KEY ("sourceReportId") REFERENCES "VisitReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VitalLog" ADD CONSTRAINT "VitalLog_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmergencyVaultDoc" ADD CONSTRAINT "EmergencyVaultDoc_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocEvent" ADD CONSTRAINT "DocEvent_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommunityEvent" ADD CONSTRAINT "CommunityEvent_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "CompanionProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRsvp" ADD CONSTRAINT "EventRsvp_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CommunityEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRsvp" ADD CONSTRAINT "EventRsvp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentConversation" ADD CONSTRAINT "AgentConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentMessage" ADD CONSTRAINT "AgentMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AgentConversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScamCheckRequest" ADD CONSTRAINT "ScamCheckRequest_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosAlert" ADD CONSTRAINT "SosAlert_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitReview" ADD CONSTRAINT "VisitReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitReview" ADD CONSTRAINT "VisitReview_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitReview" ADD CONSTRAINT "VisitReview_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanionPreference" ADD CONSTRAINT "CompanionPreference_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanionPreference" ADD CONSTRAINT "CompanionPreference_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryPostcard" ADD CONSTRAINT "MemoryPostcard_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoiceReply" ADD CONSTRAINT "VoiceReply_postcardId_fkey" FOREIGN KEY ("postcardId") REFERENCES "MemoryPostcard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChaiCheckIn" ADD CONSTRAINT "ChaiCheckIn_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoiceWellnessLog" ADD CONSTRAINT "VoiceWellnessLog_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingEvent" ADD CONSTRAINT "BookingEvent_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingEvent" ADD CONSTRAINT "BookingEvent_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChaiEscalation" ADD CONSTRAINT "ChaiEscalation_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappLink" ADD CONSTRAINT "WhatsappLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappLink" ADD CONSTRAINT "WhatsappLink_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedProposal" ADD CONSTRAINT "MedProposal_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedProposal" ADD CONSTRAINT "MedProposal_docId_fkey" FOREIGN KEY ("docId") REFERENCES "EmergencyVaultDoc"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyLink" ADD CONSTRAINT "FamilyLink_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyLink" ADD CONSTRAINT "FamilyLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyTask" ADD CONSTRAINT "FamilyTask_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedReminder" ADD CONSTRAINT "MedReminder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitExpense" ADD CONSTRAINT "VisitExpense_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitExpense" ADD CONSTRAINT "VisitExpense_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareMessage" ADD CONSTRAINT "CareMessage_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

