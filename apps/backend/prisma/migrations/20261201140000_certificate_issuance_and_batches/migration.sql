-- CreateEnum
CREATE TYPE "CertificateRecipientType" AS ENUM ('PARTICIPANT', 'SPEAKER', 'VOLUNTEER', 'SESSION_CHAIR', 'ORGANIZER');

-- CreateEnum
CREATE TYPE "CertificateBatchStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CertificateBatchItemStatus" AS ENUM ('PENDING', 'PROCESSING', 'GENERATED', 'FAILED', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CertificateIssuanceStatus" AS ENUM ('ISSUED', 'SUPERSEDED', 'REVOKED');

-- CreateTable
CREATE TABLE "CertificateTypeConfig" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "applicableRecipientTypes" "CertificateRecipientType"[],
    "defaultTemplateId" UUID,
    "eligibilityPolicy" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "allowMultipleIssuances" BOOLEAN NOT NULL DEFAULT false,
    "allowReissue" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CertificateTypeConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateSelectionSnapshot" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "certificateTypeId" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "recipientType" "CertificateRecipientType",
    "criteria" JSONB NOT NULL,
    "recipientKeys" TEXT[],
    "totalMatched" INTEGER NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CertificateSelectionSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateBatch" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "certificateTypeId" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "templateVersionId" UUID NOT NULL,
    "selectionSnapshotId" UUID,
    "createdByUserId" UUID,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "status" "CertificateBatchStatus" NOT NULL DEFAULT 'QUEUED',
    "totalRecipients" INTEGER NOT NULL,
    "eligibleRecipients" INTEGER NOT NULL,
    "processedCount" INTEGER NOT NULL DEFAULT 0,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CertificateBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateBatchItem" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "recipientType" "CertificateRecipientType" NOT NULL,
    "recipientEntityId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "recipientUserId" UUID,
    "recipientSnapshot" JSONB NOT NULL,
    "status" "CertificateBatchItemStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMPTZ(3),
    "lockedBy" VARCHAR(128),
    "errorClassification" VARCHAR(32),
    "failureReason" VARCHAR(500),
    "isReissue" BOOLEAN NOT NULL DEFAULT false,
    "reissueReason" VARCHAR(300),
    "previousCertificateId" UUID,
    "certificateId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CertificateBatchItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Certificate" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "certificateNumber" VARCHAR(64) NOT NULL,
    "verificationToken" VARCHAR(96) NOT NULL,
    "certificateTypeId" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "templateVersionId" UUID NOT NULL,
    "recipientType" "CertificateRecipientType" NOT NULL,
    "recipientEntityId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "recipientUserId" UUID,
    "recipientName" VARCHAR(200) NOT NULL,
    "recipientEmail" VARCHAR(320),
    "recipientSnapshot" JSONB NOT NULL,
    "authoritySnapshot" JSONB NOT NULL,
    "templateSnapshot" JSONB NOT NULL,
    "pdfStorageKey" VARCHAR(255) NOT NULL,
    "pdfByteSize" INTEGER NOT NULL,
    "pdfSha256" VARCHAR(64) NOT NULL,
    "status" "CertificateIssuanceStatus" NOT NULL DEFAULT 'ISSUED',
    "isActiveForScope" BOOLEAN NOT NULL DEFAULT true,
    "supersededByCertificateId" UUID,
    "reissueOfCertificateId" UUID,
    "reissueReason" VARCHAR(300),
    "revokedAt" TIMESTAMPTZ(3),
    "revokedByUserId" UUID,
    "revocationReason" VARCHAR(300),
    "issuedByUserId" UUID,
    "issuedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "batchId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "certificate_type_edition_active_idx" ON "CertificateTypeConfig"("conferenceEditionId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_type_edition_code_key" ON "CertificateTypeConfig"("conferenceEditionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_type_id_edition_key" ON "CertificateTypeConfig"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "certificate_selection_edition_actor_idx" ON "CertificateSelectionSnapshot"("conferenceEditionId", "createdByUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_batch_idempotency_key" ON "CertificateBatch"("idempotencyKey");

-- CreateIndex
CREATE INDEX "certificate_batch_edition_status_idx" ON "CertificateBatch"("conferenceEditionId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "certificate_batch_item_worker_idx" ON "CertificateBatchItem"("status", "nextAttemptAt", "lockedAt");

-- CreateIndex
CREATE INDEX "certificate_batch_item_batch_status_idx" ON "CertificateBatchItem"("batchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_batch_item_unique_recipient" ON "CertificateBatchItem"("batchId", "recipientType", "recipientEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_number_key" ON "Certificate"("certificateNumber");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_verification_token_key" ON "Certificate"("verificationToken");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_pdf_storage_key" ON "Certificate"("pdfStorageKey");

-- CreateIndex
CREATE INDEX "certificate_edition_status_issued_idx" ON "Certificate"("conferenceEditionId", "status", "issuedAt");

-- CreateIndex
CREATE INDEX "certificate_edition_member_type_idx" ON "Certificate"("conferenceEditionId", "membershipId", "certificateTypeId");

-- CreateIndex
CREATE INDEX "certificate_edition_recipient_idx" ON "Certificate"("conferenceEditionId", "recipientType", "recipientEntityId");

-- AddForeignKey
ALTER TABLE "CertificateTypeConfig" ADD CONSTRAINT "CertificateTypeConfig_defaultTemplateId_conferenceEditionI_fkey" FOREIGN KEY ("defaultTemplateId", "conferenceEditionId") REFERENCES "CertificateTemplate"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateBatch" ADD CONSTRAINT "CertificateBatch_certificateTypeId_conferenceEditionId_fkey" FOREIGN KEY ("certificateTypeId", "conferenceEditionId") REFERENCES "CertificateTypeConfig"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateBatch" ADD CONSTRAINT "CertificateBatch_templateId_conferenceEditionId_fkey" FOREIGN KEY ("templateId", "conferenceEditionId") REFERENCES "CertificateTemplate"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateBatch" ADD CONSTRAINT "CertificateBatch_selectionSnapshotId_fkey" FOREIGN KEY ("selectionSnapshotId") REFERENCES "CertificateSelectionSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateBatchItem" ADD CONSTRAINT "CertificateBatchItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "CertificateBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_certificateTypeId_conferenceEditionId_fkey" FOREIGN KEY ("certificateTypeId", "conferenceEditionId") REFERENCES "CertificateTypeConfig"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_templateId_conferenceEditionId_fkey" FOREIGN KEY ("templateId", "conferenceEditionId") REFERENCES "CertificateTemplate"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "CertificateBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;



-- Partial unique index preventing concurrent duplicate active certificates for the same member & type
CREATE UNIQUE INDEX "certificate_active_scope_unique_idx" ON "Certificate" ("conferenceEditionId", "certificateTypeId", "membershipId") WHERE "status" = 'ISSUED' AND "isActiveForScope" = true;
