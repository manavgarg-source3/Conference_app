import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SurveyService } from '../../src/modules/surveys/survey.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Participant survey tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const surveyService = new SurveyService(db);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';

let participantToken = '';
let participantMembershipId = '';
let secondParticipantToken = '';

let sessionId = '';
let surveyId = '';
let multiSurveyId = '';
let qMultiRatingId = '';
let expiredSurveyId = '';
let draftSurveyId = '';
let anonymousSurveyId = '';
let anonymousQuestionId = '';
let qRatingId = '';
let qChoiceId = '';
let qTextId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, surveyService },
  );
}

async function createParticipant(targetEditionId: string) {
  const email = `survey-part-${randomUUID().slice(0, 8)}@conf.org`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `Attendee ${randomUUID().slice(0, 4)}`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `PART-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: 'PARTICIPANT' } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
  });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return { userId: user.id, membershipId: membership.id, token };
}

describe('Participant Surveys & Feedback API (Step 9.8)', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    // Setup conference 1
    const org = await db.organization.create({
      data: {
        name: `Survey Org ${randomUUID().slice(0, 6)}`,
        slug: `survey-org-${randomUUID().slice(0, 6)}`,
      },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: {
        organizationId,
        name: 'Survey Conclave',
        slug: `survey-conclave-${randomUUID().slice(0, 6)}`,
      },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Survey Edition 2027',
        editionCode: `SURV27-${randomUUID().slice(0, 4)}`,
        year: 2027,
        startDate: new Date('2027-02-15T00:00:00.000Z'),
        endDate: new Date('2027-02-17T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    // Setup conference 2 (for cross-conference isolation)
    const otherOrg = await db.organization.create({
      data: {
        name: `Other Org ${randomUUID().slice(0, 6)}`,
        slug: `other-org-${randomUUID().slice(0, 6)}`,
      },
    });
    otherOrganizationId = otherOrg.id;

    const otherSeries = await db.conferenceSeries.create({
      data: {
        organizationId: otherOrganizationId,
        name: 'Other Conclave',
        slug: `other-conclave-${randomUUID().slice(0, 6)}`,
      },
    });
    otherSeriesId = otherSeries.id;

    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: otherOrganizationId,
        conferenceSeriesId: otherSeriesId,
        name: 'Other Edition 2027',
        editionCode: `OTHR27-${randomUUID().slice(0, 4)}`,
        year: 2027,
        startDate: new Date('2027-02-15T00:00:00.000Z'),
        endDate: new Date('2027-02-17T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    otherEditionId = otherEdition.id;

    // Create roles for editions
    const roles = [
      { code: 'ADMINISTRATOR', name: 'Admin', isSystemRole: true },
      { code: 'PARTICIPANT', name: 'Participant', isSystemRole: true },
    ];
    for (const r of roles) {
      for (const ed of [editionId, otherEditionId]) {
        await db.conferenceRole.create({
          data: { conferenceEditionId: ed, code: r.code, name: r.name, isSystemRole: r.isSystemRole },
        });
      }
    }

    // Create participant
    const part = await createParticipant(editionId);
    participantToken = part.token;
    participantMembershipId = part.membershipId;
    secondParticipantToken = (await createParticipant(editionId)).token;

    // Create published session
    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Keynote: Scalable Cloud Architecture',
        sessionType: 'PRESENTATION',
        status: 'PUBLISHED',
        timezone: 'Asia/Kolkata',
      },
    });
    sessionId = session.id;

    // Create active survey with multiple submissions allowed for idempotency test
    const multiSurvey = await db.survey.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Multi Submission Survey',
        targetType: 'CONFERENCE',
        status: 'PUBLISHED',
        allowMultipleSubmissions: true,
        estimatedMinutes: 1,
        questions: {
          create: [
            {
              questionText: 'Quick Rating',
              questionType: 'RATING_5',
              isRequired: true,
              minRating: 1,
              maxRating: 5,
            },
          ],
        },
      },
      include: { questions: true },
    });
    multiSurveyId = multiSurvey.id;
    qMultiRatingId = multiSurvey.questions[0]!.id;
    const survey = await db.survey.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Keynote Feedback Survey',
        description: 'Please rate the keynote speech',
        targetType: 'SESSION',
        sessionId,
        status: 'PUBLISHED',
        estimatedMinutes: 2,
        questions: {
          create: [
            {
              questionText: 'How would you rate the presentation?',
              questionType: 'RATING_5',
              isRequired: true,
              minRating: 1,
              maxRating: 5,
              displayOrder: 1,
            },
            {
              questionText: 'Which topic was most valuable?',
              questionType: 'SINGLE_CHOICE',
              isRequired: false,
              options: ['Architecture', 'Implementation', 'Governance'],
              displayOrder: 2,
            },
            {
              questionText: 'Any additional thoughts or suggestions?',
              questionType: 'TEXT',
              isRequired: false,
              displayOrder: 3,
            },
          ],
        },
      },
      include: { questions: true },
    });
    surveyId = survey.id;
    qRatingId = survey.questions.find((q) => q.questionType === 'RATING_5')!.id;
    qChoiceId = survey.questions.find((q) => q.questionType === 'SINGLE_CHOICE')!.id;
    qTextId = survey.questions.find((q) => q.questionType === 'TEXT')!.id;

    // Create expired survey
    const expired = await db.survey.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Expired Survey',
        targetType: 'CONFERENCE',
        status: 'PUBLISHED',
        startDate: new Date(Date.now() - 86400000 * 5),
        endDate: new Date(Date.now() - 86400000 * 2),
        questions: {
          create: [
            {
              questionText: 'Rate overall event',
              questionType: 'RATING_5',
              isRequired: true,
            },
          ],
        },
      },
    });
    expiredSurveyId = expired.id;

    const draft = await db.survey.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Unpublished Draft',
        status: 'DRAFT',
        questions: { create: [{ questionText: 'Draft question', questionType: 'TEXT', isRequired: false }] },
      },
    });
    draftSurveyId = draft.id;

    const anonymousSurvey = await db.survey.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Anonymous Feedback',
        status: 'PUBLISHED',
        isAnonymous: true,
        allowMultipleSubmissions: true,
        questions: { create: [{ questionText: 'What should improve?', questionType: 'TEXT', isRequired: true }] },
      },
      include: { questions: true },
    });
    anonymousSurveyId = anonymousSurvey.id;
    anonymousQuestionId = anonymousSurvey.questions[0]!.id;
  });

  afterAll(async () => {
    await db.surveyAnswer.deleteMany({
      where: { response: { conferenceEditionId: { in: [editionId, otherEditionId] } } },
    });
    await db.surveyResponse.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.surveyQuestion.deleteMany({ where: { survey: { conferenceEditionId: { in: [editionId, otherEditionId] } } } });
    await db.survey.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.session.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
    await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.conferenceEdition.deleteMany({ where: { id: { in: [editionId, otherEditionId] } } });
    await db.conferenceSeries.deleteMany({ where: { id: { in: [seriesId, otherSeriesId] } } });
    await db.organization.deleteMany({ where: { id: { in: [organizationId, otherOrganizationId] } } });
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    await db.$disconnect();
  });

  it('lists active surveys for the authenticated participant with completion status', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/surveys`)
      .set('Authorization', `Bearer ${participantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.surveys)).toBe(true);

    const keynoteSurvey = res.body.data.surveys.find((s: any) => s.id === surveyId);
    expect(keynoteSurvey).toBeDefined();
    expect(keynoteSurvey.title).toBe('Keynote Feedback Survey');
    expect(keynoteSurvey.isCompleted).toBe(false);
    expect(keynoteSurvey.questionCount).toBe(3);
  });

  it('retrieves survey details with ordered questions', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/surveys/${surveyId}`)
      .set('Authorization', `Bearer ${participantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.survey.id).toBe(surveyId);
    expect(res.body.data.survey.questions).toHaveLength(3);
    expect(res.body.data.survey.questions[0].questionType).toBe('RATING_5');
    expect(res.body.data.survey.questions[1].questionType).toBe('SINGLE_CHOICE');
    expect(res.body.data.survey.questions[1].options).toContain('Architecture');
  });

  it('retrieves session-specific feedback survey via session ID lookup', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/surveys/session/${sessionId}`)
      .set('Authorization', `Bearer ${participantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.survey.id).toBe(surveyId);
    expect(res.body.data.survey.sessionId).toBe(sessionId);
  });

  it('rejects survey submission when required question is missing', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        answers: [
          {
            questionId: qChoiceId,
            selectedOptions: ['Architecture'],
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('REQUIRED_QUESTION_MISSING');
  });

  it('rejects survey submission with invalid rating range', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        answers: [
          {
            questionId: qRatingId,
            ratingValue: 5,
          },
          {
            questionId: qChoiceId,
            selectedOptions: ['InvalidOptionName'],
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_OPTION');
  });

  it('submits valid survey response successfully', async () => {
    const clientSubmissionId = randomUUID();
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        clientSubmissionId,
        answers: [
          {
            questionId: qRatingId,
            ratingValue: 5,
          },
          {
            questionId: qChoiceId,
            selectedOptions: ['Architecture'],
          },
          {
            questionId: qTextId,
            textValue: 'Excellent speaker insights!',
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.responseId).toBeDefined();

    // Verify it is now marked completed in list
    const listRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/surveys`)
      .set('Authorization', `Bearer ${participantToken}`);

    const keynote = listRes.body.data.surveys.find((s: any) => s.id === surveyId);
    expect(keynote.isCompleted).toBe(true);
  });

  it('enforces idempotency on duplicate clientSubmissionId without error', async () => {
    const clientSubmissionId = randomUUID();
    // First submit
    const res1 = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${multiSurveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        clientSubmissionId,
        answers: [
          {
            questionId: qMultiRatingId,
            ratingValue: 5,
          },
        ],
      });
    expect(res1.status).toBe(200);

    // Second submit with same clientSubmissionId
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${multiSurveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        clientSubmissionId,
        answers: [
          {
            questionId: qMultiRatingId,
            ratingValue: 5,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.message).toBe('Survey response already processed');
  });

  it('does not expose or acknowledge another participant response when an idempotency key is reused', async () => {
    const clientSubmissionId = randomUUID();
    const first = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${multiSurveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ clientSubmissionId, answers: [{ questionId: qMultiRatingId, ratingValue: 4 }] });
    expect(first.status).toBe(200);

    const replay = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${multiSurveyId}/responses`)
      .set('Authorization', `Bearer ${secondParticipantToken}`)
      .send({ clientSubmissionId, answers: [{ questionId: qMultiRatingId, ratingValue: 4 }] });

    expect(replay.status).toBe(409);
    expect(replay.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(replay.body.data).toBeUndefined();
    expect(replay.body.data?.responseId).toBeUndefined();
  });

  it('rejects answers whose value fields do not match the question type', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${secondParticipantToken}`)
      .send({ answers: [{ questionId: qRatingId, textValue: 'This is not a rating' }] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ANSWER_TYPE_MISMATCH');
  });

  it('rejects question IDs from a different survey and duplicate answers for one question', async () => {
    const wrongSurveyQuestion = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${secondParticipantToken}`)
      .send({ answers: [{ questionId: qMultiRatingId, ratingValue: 3 }] });
    expect(wrongSurveyQuestion.status).toBe(400);
    expect(wrongSurveyQuestion.body.error.code).toBe('INVALID_QUESTION');

    const duplicateAnswer = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${secondParticipantToken}`)
      .send({ answers: [{ questionId: qRatingId, ratingValue: 3 }, { questionId: qRatingId, ratingValue: 4 }] });
    expect(duplicateAnswer.status).toBe(400);
    expect(duplicateAnswer.body.error.code).toBe('DUPLICATE_QUESTION_ANSWER');
  });

  it('does not return participant identity or answer content from anonymous submission APIs', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${anonymousSurveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ answers: [{ questionId: anonymousQuestionId, textValue: 'More accessible rooms.' }] });

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(['message', 'responseId', 'submittedAt']);
    expect(JSON.stringify(res.body)).not.toContain(participantMembershipId);
    expect(JSON.stringify(res.body)).not.toContain('More accessible rooms.');
  });

  it('does not expose draft surveys to participants', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/surveys/${draftSurveyId}`)
      .set('Authorization', `Bearer ${participantToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('SURVEY_NOT_FOUND');
  });

  it('rejects duplicate submission when multiple submissions are disallowed and new submission ID provided', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        clientSubmissionId: randomUUID(),
        answers: [
          {
            questionId: qRatingId,
            ratingValue: 4,
          },
        ],
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_SUBMITTED');
  });

  it('serializes concurrent single-submission attempts for one participant', async () => {
    const submit = () => request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${surveyId}/responses`)
      .set('Authorization', `Bearer ${secondParticipantToken}`)
      .send({ clientSubmissionId: randomUUID(), answers: [{ questionId: qRatingId, ratingValue: 4 }] });

    const results = await Promise.all([submit(), submit()]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    expect(results.find((result) => result.status === 409)?.body.error.code).toBe('ALREADY_SUBMITTED');
  });

  it('rejects submission to an expired survey', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/surveys/${expiredSurveyId}/responses`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        answers: [
          {
            questionId: randomUUID(),
            ratingValue: 5,
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SURVEY_EXPIRED');
  });

  it('enforces conference edition isolation and rejects cross-conference access', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${otherEditionId}/surveys/${surveyId}`)
      .set('Authorization', `Bearer ${participantToken}`);

    // Since participant has no membership in otherEditionId, authorization middleware rejects with 403
    expect(res.status).toBe(403);
  });
});
