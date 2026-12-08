-- Phase 3: Certificate Delivery Channels, Attempts, Email Webhooks & Verification Preferences

ALTER TABLE "CertificateSettings"
  ADD COLUMN IF NOT EXISTS "showRecipientNameOnPublicVerify" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "CertificateBatch"
  ADD COLUMN IF NOT EXISTS "enableInAppAvailability" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "enablePushNotification" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "enableEmailDelivery" BOOLEAN NOT NULL DEFAULT true;

DO $$ BEGIN
  CREATE TYPE "CertificateDeliveryChannel" AS ENUM ('IN_APP', 'PUSH', 'EMAIL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CertificateDeliveryState" AS ENUM (
    'NOT_REQUESTED',
    'PENDING',
    'PROCESSING',
    'AVAILABLE',
    'ACCEPTED_BY_PROVIDER',
    'DELIVERED',
    'BOUNCED',
    'FAILED',
    'SUPPRESSED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CertificateDeliveryRecord" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "conferenceEditionId" UUID NOT NULL,
  "certificateId" UUID NOT NULL,
  "recipientUserId" UUID,
  "recipientEmail" VARCHAR(320),
  "channel" "CertificateDeliveryChannel" NOT NULL,
  "idempotencyKey" VARCHAR(180) NOT NULL,
  "state" "CertificateDeliveryState" NOT NULL DEFAULT 'PENDING',
  "provider" VARCHAR(64),
  "providerReference" VARCHAR(255),
  "notificationOutboxId" UUID,
  "notificationId" UUID,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 4,
  "nextRetryAt" TIMESTAMPTZ(3),
  "lockedAt" TIMESTAMPTZ(3),
  "lockedBy" VARCHAR(128),
  "lastAttemptAt" TIMESTAMPTZ(3),
  "deliveredAt" TIMESTAMPTZ(3),
  "lastErrorCode" VARCHAR(80),
  "lastErrorClassification" VARCHAR(32),
  "lastErrorMessage" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "CertificateDeliveryRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CertificateDeliveryRecord_certificateId_fkey"
    FOREIGN KEY ("certificateId") REFERENCES "Certificate"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "certificate_delivery_idempotency_key"
  ON "CertificateDeliveryRecord"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "certificate_delivery_cert_channel_key"
  ON "CertificateDeliveryRecord"("certificateId", "channel");
CREATE INDEX IF NOT EXISTS "certificate_delivery_edition_channel_state_idx"
  ON "CertificateDeliveryRecord"("conferenceEditionId", "channel", "state");
CREATE INDEX IF NOT EXISTS "certificate_delivery_worker_idx"
  ON "CertificateDeliveryRecord"("channel", "state", "nextRetryAt", "lockedAt");

CREATE TABLE IF NOT EXISTS "CertificateDeliveryAttempt" (
  "id" UUID NOT NULL,
  "deliveryRecordId" UUID NOT NULL,
  "conferenceEditionId" UUID NOT NULL,
  "attemptNumber" INTEGER NOT NULL,
  "channel" "CertificateDeliveryChannel" NOT NULL,
  "provider" VARCHAR(64),
  "providerReference" VARCHAR(255),
  "resultState" "CertificateDeliveryState" NOT NULL,
  "errorClassification" VARCHAR(32),
  "errorCode" VARCHAR(80),
  "errorMessage" VARCHAR(500),
  "triggeredByUserId" UUID,
  "triggerReason" VARCHAR(300),
  "attemptedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CertificateDeliveryAttempt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CertificateDeliveryAttempt_deliveryRecordId_fkey"
    FOREIGN KEY ("deliveryRecordId") REFERENCES "CertificateDeliveryRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "certificate_delivery_attempt_record_idx"
  ON "CertificateDeliveryAttempt"("deliveryRecordId", "attemptedAt");

CREATE TABLE IF NOT EXISTS "CertificateEmailWebhookEvent" (
  "id" UUID NOT NULL,
  "provider" VARCHAR(64) NOT NULL,
  "providerEventId" VARCHAR(180) NOT NULL,
  "eventType" VARCHAR(64) NOT NULL,
  "deliveryRecordId" UUID NOT NULL,
  "eventTimestamp" TIMESTAMPTZ(3) NOT NULL,
  "payloadDigest" VARCHAR(64) NOT NULL,
  "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CertificateEmailWebhookEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CertificateEmailWebhookEvent_deliveryRecordId_fkey"
    FOREIGN KEY ("deliveryRecordId") REFERENCES "CertificateDeliveryRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "certificate_email_webhook_event_id_key"
  ON "CertificateEmailWebhookEvent"("providerEventId");
CREATE INDEX IF NOT EXISTS "certificate_email_webhook_delivery_idx"
  ON "CertificateEmailWebhookEvent"("deliveryRecordId", "receivedAt");
