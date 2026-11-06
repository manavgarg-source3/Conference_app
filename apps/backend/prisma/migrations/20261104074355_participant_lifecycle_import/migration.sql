-- CreateEnum
CREATE TYPE "ParticipantImportBatchStatus" AS ENUM ('PROCESSING', 'COMPLETE');

-- CreateEnum
CREATE TYPE "ParticipantImportRowStatus" AS ENUM ('PROCESSING', 'COMPLETE');

-- CreateTable
CREATE TABLE "ParticipantImportBatch" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "requestedByUserId" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "payloadHash" CHAR(64) NOT NULL,
    "totalRows" INTEGER NOT NULL,
    "status" "ParticipantImportBatchStatus" NOT NULL DEFAULT 'PROCESSING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ParticipantImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipantImportRow" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "status" "ParticipantImportRowStatus" NOT NULL DEFAULT 'PROCESSING',
    "result" JSONB NOT NULL,
    "membershipId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ParticipantImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "participant_import_edition_created_idx" ON "ParticipantImportBatch"("conferenceEditionId", "createdAt");

-- CreateIndex
CREATE INDEX "participant_import_status_updated_idx" ON "ParticipantImportBatch"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "participant_import_edition_key_key" ON "ParticipantImportBatch"("conferenceEditionId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "participant_import_row_batch_status_idx" ON "ParticipantImportRow"("batchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "participant_import_row_batch_number_key" ON "ParticipantImportRow"("batchId", "rowNumber");

-- AddForeignKey
ALTER TABLE "ParticipantImportBatch" ADD CONSTRAINT "ParticipantImportBatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantImportBatch" ADD CONSTRAINT "ParticipantImportBatch_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantImportBatch" ADD CONSTRAINT "ParticipantImportBatch_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantImportRow" ADD CONSTRAINT "ParticipantImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ParticipantImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantImportRow" ADD CONSTRAINT "ParticipantImportRow_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "ConferenceMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
