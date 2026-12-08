-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('GENERAL', 'IMPORTANT_ANNOUNCEMENT', 'PROGRAMME_SCHEDULE', 'SESSION_REMINDER', 'REGISTRATION', 'PAYMENT', 'HELPDESK', 'TRANSPORT', 'VENUE', 'CERTIFICATE', 'SECURITY_ACCOUNT', 'EMERGENCY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('PUSH', 'IN_APP', 'EMAIL', 'SMS');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENDING', 'SENT', 'PARTIALLY_FAILED', 'FAILED', 'CANCELLED');

-- AlterEnum NotificationType additions
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SURVEY_INVITE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REGISTRATION';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CERTIFICATE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'VENUE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'EMERGENCY';

-- AlterTable Notification
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "campaignId" UUID;

-- AlterTable NotificationOutbox
ALTER TABLE "NotificationOutbox" ADD COLUMN IF NOT EXISTS "campaignId" UUID;

-- CreateTable NotificationTemplate
CREATE TABLE IF NOT EXISTS "NotificationTemplate" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID,
    "name" VARCHAR(128) NOT NULL,
    "description" VARCHAR(255),
    "category" "NotificationCategory" NOT NULL DEFAULT 'GENERAL',
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "defaultPriority" "NotificationPriority" NOT NULL DEFAULT 'NORMAL',
    "channels" "NotificationChannel"[],
    "deepLink" VARCHAR(255),
    "variables" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "NotificationTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable NotificationCampaign
CREATE TABLE IF NOT EXISTS "NotificationCampaign" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "category" "NotificationCategory" NOT NULL DEFAULT 'GENERAL',
    "priority" "NotificationPriority" NOT NULL DEFAULT 'NORMAL',
    "mediaUrl" VARCHAR(512),
    "actionButtonText" VARCHAR(64),
    "actionButtonUrl" VARCHAR(512),
    "deepLink" VARCHAR(255),
    "channels" "NotificationChannel"[],
    "targetCriteria" JSONB NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledAt" TIMESTAMPTZ(3),
    "timezone" VARCHAR(64),
    "recurringConfig" JSONB,
    "sentAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "lockedAt" TIMESTAMPTZ(3),
    "lockedBy" VARCHAR(128),
    "estimatedRecipients" INTEGER NOT NULL DEFAULT 0,
    "actualRecipients" INTEGER NOT NULL DEFAULT 0,
    "successfulDeliveries" INTEGER NOT NULL DEFAULT 0,
    "failedDeliveries" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID NOT NULL,
    "updatedById" UUID,
    "templateId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "NotificationCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "notification_campaign_edition_status_idx" ON "NotificationCampaign"("conferenceEditionId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "notification_campaign_status_scheduled_idx" ON "NotificationCampaign"("status", "scheduledAt");
CREATE INDEX IF NOT EXISTS "notification_template_edition_category_idx" ON "NotificationTemplate"("conferenceEditionId", "category");
CREATE INDEX IF NOT EXISTS "notification_campaign_idx" ON "Notification"("campaignId");
CREATE INDEX IF NOT EXISTS "notification_outbox_campaign_idx" ON "NotificationOutbox"("campaignId");

-- AddForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_campaignId_fkey";
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "NotificationCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "NotificationOutbox" DROP CONSTRAINT IF EXISTS "NotificationOutbox_campaignId_fkey";
ALTER TABLE "NotificationOutbox" ADD CONSTRAINT "NotificationOutbox_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "NotificationCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "NotificationCampaign" DROP CONSTRAINT IF EXISTS "NotificationCampaign_conferenceEditionId_fkey";
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT "NotificationCampaign_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "NotificationCampaign" DROP CONSTRAINT IF EXISTS "NotificationCampaign_createdById_fkey";
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT "NotificationCampaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "NotificationCampaign" DROP CONSTRAINT IF EXISTS "NotificationCampaign_templateId_fkey";
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT "NotificationCampaign_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "NotificationTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "NotificationTemplate" DROP CONSTRAINT IF EXISTS "NotificationTemplate_conferenceEditionId_fkey";
ALTER TABLE "NotificationTemplate" ADD CONSTRAINT "NotificationTemplate_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
