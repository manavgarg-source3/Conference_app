-- CreateTable
CREATE TABLE "UserSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "tokenFamilyId" UUID NOT NULL,
    "generation" INTEGER NOT NULL DEFAULT 0,
    "deviceId" VARCHAR(160),
    "deviceName" VARCHAR(160),
    "platform" VARCHAR(32),
    "ipAddress" INET,
    "userAgent" VARCHAR(1024),
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "lastUsedAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_session_token_hash_format_check" CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "user_session_generation_nonnegative_check" CHECK ("generation" >= 0),
    CONSTRAINT "user_session_expiry_after_creation_check" CHECK ("expiresAt" > "createdAt")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_session_token_hash_key" ON "UserSession"("tokenHash");

-- CreateIndex
CREATE INDEX "user_session_user_active_expiry_idx" ON "UserSession"("userId", "revokedAt", "expiresAt");

-- CreateIndex
CREATE INDEX "user_session_family_revoked_idx" ON "UserSession"("tokenFamilyId", "revokedAt");

-- CreateIndex
CREATE INDEX "user_session_device_user_idx" ON "UserSession"("deviceId", "userId");

-- CreateIndex
CREATE INDEX "user_session_expiration_idx" ON "UserSession"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_session_family_generation_key" ON "UserSession"("tokenFamilyId", "generation");

-- A token family can have at most one live generation at a time.
CREATE UNIQUE INDEX "user_session_one_active_generation_per_family_key"
    ON "UserSession"("tokenFamilyId") WHERE "revokedAt" IS NULL;

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
