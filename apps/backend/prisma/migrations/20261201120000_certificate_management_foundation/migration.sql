-- CreateEnum
CREATE TYPE "CertificateAssetKind" AS ENUM ('BACKGROUND', 'SIGNATURE', 'SEAL');

-- CreateEnum
CREATE TYPE "CertificateTemplateStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CertificateVersionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CertificateOrientation" AS ENUM ('LANDSCAPE', 'PORTRAIT');

-- CreateTable
CREATE TABLE "CertificateAsset" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "kind" "CertificateAssetKind" NOT NULL,
    "storageKey" VARCHAR(255) NOT NULL,
    "originalFilename" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(64) NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "widthPx" INTEGER NOT NULL,
    "heightPx" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "uploadedByUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CertificateAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateTemplate" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "CertificateTemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersionId" UUID,
    "activeVersionId" UUID,
    "latestVersionNumber" INTEGER NOT NULL DEFAULT 1,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdByUserId" UUID,
    "updatedByUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CertificateTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateTemplateVersion" (
    "id" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "status" "CertificateVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "backgroundAssetId" UUID,
    "canvasWidthPx" INTEGER NOT NULL,
    "canvasHeightPx" INTEGER NOT NULL,
    "orientation" "CertificateOrientation" NOT NULL DEFAULT 'LANDSCAPE',
    "fields" JSONB NOT NULL,
    "createdByUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CertificateTemplateVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateSettings" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "authorityName" VARCHAR(200),
    "authorityTitle" VARCHAR(200),
    "organizationName" VARCHAR(240),
    "signerName" VARCHAR(200),
    "signerDesignation" VARCHAR(200),
    "signatureAssetId" UUID,
    "sealAssetId" UUID,
    "emailSubject" VARCHAR(255),
    "emailBodyTemplate" TEXT,
    "gradientPresets" JSONB NOT NULL DEFAULT '[]',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "updatedByUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CertificateSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "certificate_asset_storage_key" ON "CertificateAsset"("storageKey");

-- CreateIndex
CREATE INDEX "certificate_asset_edition_kind_idx" ON "CertificateAsset"("conferenceEditionId", "kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_asset_id_edition_key" ON "CertificateAsset"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "certificate_template_edition_status_idx" ON "CertificateTemplate"("conferenceEditionId", "status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_template_id_edition_key" ON "CertificateTemplate"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "certificate_template_version_edition_idx" ON "CertificateTemplateVersion"("conferenceEditionId", "templateId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_template_version_number_key" ON "CertificateTemplateVersion"("templateId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_settings_edition_key" ON "CertificateSettings"("conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_settings_edition_org_key" ON "CertificateSettings"("conferenceEditionId", "organizationId");

-- AddForeignKey
ALTER TABLE "CertificateAsset" ADD CONSTRAINT "CertificateAsset_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateAsset" ADD CONSTRAINT "CertificateAsset_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateAsset" ADD CONSTRAINT "CertificateAsset_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplate" ADD CONSTRAINT "CertificateTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplate" ADD CONSTRAINT "CertificateTemplate_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplate" ADD CONSTRAINT "CertificateTemplate_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplate" ADD CONSTRAINT "CertificateTemplate_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplateVersion" ADD CONSTRAINT "CertificateTemplateVersion_templateId_conferenceEditionId_fkey" FOREIGN KEY ("templateId", "conferenceEditionId") REFERENCES "CertificateTemplate"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplateVersion" ADD CONSTRAINT "CertificateTemplateVersion_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplateVersion" ADD CONSTRAINT "CertificateTemplateVersion_backgroundAssetId_conferenceEdi_fkey" FOREIGN KEY ("backgroundAssetId", "conferenceEditionId") REFERENCES "CertificateAsset"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplateVersion" ADD CONSTRAINT "CertificateTemplateVersion_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateSettings" ADD CONSTRAINT "CertificateSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateSettings" ADD CONSTRAINT "CertificateSettings_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateSettings" ADD CONSTRAINT "CertificateSettings_signatureAssetId_conferenceEditionId_fkey" FOREIGN KEY ("signatureAssetId", "conferenceEditionId") REFERENCES "CertificateAsset"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateSettings" ADD CONSTRAINT "CertificateSettings_sealAssetId_conferenceEditionId_fkey" FOREIGN KEY ("sealAssetId", "conferenceEditionId") REFERENCES "CertificateAsset"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateSettings" ADD CONSTRAINT "CertificateSettings_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
