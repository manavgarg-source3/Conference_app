-- CreateEnum
CREATE TYPE "SurveyTargetType" AS ENUM ('CONFERENCE', 'SESSION', 'SPEAKER');

-- CreateEnum
CREATE TYPE "SurveyStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SurveyQuestionType" AS ENUM ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'RATING_5', 'TEXT', 'BOOLEAN');

-- CreateTable
CREATE TABLE "Survey" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "targetType" "SurveyTargetType" NOT NULL DEFAULT 'CONFERENCE',
    "sessionId" UUID,
    "speakerProfileId" UUID,
    "status" "SurveyStatus" NOT NULL DEFAULT 'PUBLISHED',
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "allowMultipleSubmissions" BOOLEAN NOT NULL DEFAULT false,
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 3,
    "startDate" TIMESTAMPTZ(3),
    "endDate" TIMESTAMPTZ(3),
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Survey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SurveyQuestion" (
    "id" UUID NOT NULL,
    "surveyId" UUID NOT NULL,
    "questionText" VARCHAR(500) NOT NULL,
    "helpText" VARCHAR(500),
    "questionType" "SurveyQuestionType" NOT NULL DEFAULT 'SINGLE_CHOICE',
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "minRating" INTEGER NOT NULL DEFAULT 1,
    "maxRating" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SurveyQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SurveyResponse" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "surveyId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "sessionId" UUID,
    "speakerProfileId" UUID,
    "clientSubmissionId" UUID,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SurveyResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SurveyAnswer" (
    "id" UUID NOT NULL,
    "surveyResponseId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "selectedOptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ratingValue" INTEGER,
    "textValue" TEXT,
    "booleanValue" BOOLEAN,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SurveyAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "survey_edition_status_idx" ON "Survey"("conferenceEditionId", "status");

-- CreateIndex
CREATE INDEX "survey_edition_target_type_idx" ON "Survey"("conferenceEditionId", "targetType");

-- CreateIndex
CREATE INDEX "survey_edition_session_idx" ON "Survey"("conferenceEditionId", "sessionId");

-- CreateIndex
CREATE INDEX "survey_edition_speaker_idx" ON "Survey"("conferenceEditionId", "speakerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "survey_id_edition_key" ON "Survey"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "survey_question_survey_order_idx" ON "SurveyQuestion"("surveyId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "survey_response_client_submission_id_key" ON "SurveyResponse"("clientSubmissionId");

-- CreateIndex
CREATE INDEX "survey_response_edition_survey_idx" ON "SurveyResponse"("conferenceEditionId", "surveyId");

-- CreateIndex
CREATE INDEX "survey_response_survey_membership_idx" ON "SurveyResponse"("surveyId", "membershipId");

-- CreateIndex
CREATE INDEX "survey_response_edition_membership_idx" ON "SurveyResponse"("conferenceEditionId", "membershipId");

-- CreateIndex
CREATE INDEX "survey_response_edition_session_idx" ON "SurveyResponse"("conferenceEditionId", "sessionId");

-- CreateIndex
CREATE INDEX "survey_answer_response_idx" ON "SurveyAnswer"("surveyResponseId");

-- CreateIndex
CREATE INDEX "survey_answer_question_idx" ON "SurveyAnswer"("questionId");

-- AddForeignKey
ALTER TABLE "Survey" ADD CONSTRAINT "Survey_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Survey" ADD CONSTRAINT "Survey_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES "Session"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Survey" ADD CONSTRAINT "Survey_speakerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("speakerProfileId", "conferenceEditionId") REFERENCES "SpeakerProfile"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_surveyId_conferenceEditionId_fkey" FOREIGN KEY ("surveyId", "conferenceEditionId") REFERENCES "Survey"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES "Session"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_speakerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("speakerProfileId", "conferenceEditionId") REFERENCES "SpeakerProfile"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyAnswer" ADD CONSTRAINT "SurveyAnswer_surveyResponseId_fkey" FOREIGN KEY ("surveyResponseId") REFERENCES "SurveyResponse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurveyAnswer" ADD CONSTRAINT "SurveyAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
