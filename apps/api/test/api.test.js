import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import argon2 from 'argon2';
import mongoose from 'mongoose';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Payment } from '../src/models/Payment.js';
import { Ticket } from '../src/models/Ticket.js';
import { isAllowedRequestOrigin } from '../src/middleware/auth.js';
import MongoStore from 'connect-mongo';

let mongo;
let app;
let uploadDir;
let sessionStore;
let csrfToken;
let studentAgent;
let adminAgent;
let eventId;

const config = {
  NODE_ENV: 'test', MONGODB_URI: '', SESSION_SECRET: 'test-session-secret-should-never-be-reused-0001',
  APP_ORIGIN: 'http://localhost:3000', SESSION_MAX_AGE_MS: 60 * 60 * 1000,
  COOKIE_SECURE: false, PORT: 4000, UPLOAD_DIR: '',
  STORAGE_PROVIDER: 'local', TICKET_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  RAZORPAY_KEY_ID: 'rzp_test_passentry', RAZORPAY_KEY_SECRET: 'test-razorpay-secret', RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret',
};

test('development origin validation accepts equivalent loopback hostnames only', () => {
  const development = { ...config, NODE_ENV: 'development', APP_ORIGIN: 'http://127.0.0.1:5173' };
  assert.equal(isAllowedRequestOrigin('http://localhost:5173', development), true);
  assert.equal(isAllowedRequestOrigin('http://127.0.0.1:5173', development), true);
  assert.equal(isAllowedRequestOrigin('http://localhost:5174', development), true);
  assert.equal(isAllowedRequestOrigin('http://localhost:5175', development), false);
  assert.equal(isAllowedRequestOrigin('https://localhost:5173', development), false);
  assert.equal(isAllowedRequestOrigin('https://outside.example', development), false);
  assert.equal(isAllowedRequestOrigin('http://127.0.0.1:5173', { ...development, NODE_ENV: 'production' }), false);
});

async function fetchCsrf(agent) {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return response.body.data.csrfToken;
}

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.14' } });
  config.MONGODB_URI = mongo.getUri();
  uploadDir = await mkdtemp(path.join(os.tmpdir(), 'passentry-api-'));
  config.UPLOAD_DIR = uploadDir;
  await mongoose.connect(config.MONGODB_URI);
  await Promise.all([User.init(), Event.init(), Registration.init(), Payment.init(), Ticket.init()]);
  sessionStore = MongoStore.create({ mongoUrl: config.MONGODB_URI, collectionName: 'sessions-test' });
  app = createApp({ config, sessionStore });
  studentAgent = request.agent(app);
  adminAgent = request.agent(app);
});

after(async () => {
  await sessionStore?.close();
  await mongoose.disconnect();
  await mongo?.stop();
  if (uploadDir) await rm(uploadDir, { recursive: true, force: true });
});

test('health endpoints report liveness and database readiness', async () => {
  await request(app).get('/api/v1/health/live').expect(200).expect(({ body }) => assert.equal(body.data.status, 'ok'));
  await request(app).get('/api/v1/health/ready').expect(200).expect(({ body }) => assert.equal(body.data.status, 'ready'));
});

test('public registration ignores no extra privilege fields and creates student only', async () => {
  csrfToken = await fetchCsrf(studentAgent);
  await studentAgent.post('/api/v1/auth/register').set('x-csrf-token', csrfToken)
    .send({ name: 'Riya Kapoor', email: 'RIYA@EXAMPLE.EDU', password: 'a-long-test-password', role: 'admin' })
    .expect(400).expect(({ body }) => assert.equal(body.error.code, 'VALIDATION_ERROR'));

  await studentAgent.post('/api/v1/auth/register').set('x-csrf-token', csrfToken)
    .send({ name: 'Riya Kapoor', email: 'RIYA@EXAMPLE.EDU', password: 'a-long-test-password' })
    .expect(201).expect(({ body }) => {
      assert.equal(body.data.user.email, 'riya@example.edu');
      assert.equal(body.data.user.role, 'student');
      assert.equal('passwordHash' in body.data.user, false);
    });
  const stored = await User.findOne({ email: 'riya@example.edu' }).select('+passwordHash');
  assert.equal(stored.role, 'student');
  assert.notEqual(stored.passwordHash, 'a-long-test-password');
  await studentAgent.get('/api/v1/auth/me').expect(200).expect(({ body }) => assert.equal(body.data.user.role, 'student'));
});

test('CSRF checks reject missing tokens and wrong request origins', async () => {
  await studentAgent.post('/api/v1/auth/logout').expect(403).expect(({ body }) => assert.equal(body.error.code, 'CSRF_INVALID'));
  const freshToken = await fetchCsrf(studentAgent);
  await studentAgent.post('/api/v1/auth/logout').set('x-csrf-token', freshToken).set('origin', 'https://not-campus.example')
    .expect(403).expect(({ body }) => assert.equal(body.error.code, 'BAD_ORIGIN'));
});

test('admin event routes require an authenticated admin and validate input', async () => {
  await request(app).post('/api/v1/admin/events').expect(401);
  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.post('/api/v1/auth/register').set('x-csrf-token', csrfToken)
    .send({ name: 'Student Admin Probe', email: 'probe@example.edu', password: 'another-long-test-password' }).expect(201);
  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.get('/api/v1/admin/events').expect(403);

  const passwordHash = await argon2.hash('admin-test-password-123', { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const adminUser = await User.create({ name: 'Event Admin', email: 'admin@example.edu', passwordHash, role: 'admin' });
  const loginCsrf = await fetchCsrf(adminAgent);
  await adminAgent.post('/api/v1/auth/logout').set('x-csrf-token', loginCsrf).expect(200);
  const loginToken = await fetchCsrf(adminAgent);
  await adminAgent.post('/api/v1/auth/login').set('x-csrf-token', loginToken)
    .send({ email: 'admin@example.edu', password: 'admin-test-password-123' }).expect(200);
  assert.equal(adminUser.role, 'admin');
  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', csrfToken).send({ title: 'Too small' })
    .expect(400).expect(({ body }) => assert.equal(body.error.code, 'VALIDATION_ERROR'));
});

test('admin can create, publish, update and archive an event; public reads expose published events only', async () => {
  const payload = {
    title: 'Aurora Campus Fest', category: 'Culture', description: 'A campus evening with music and student art.',
    venue: 'Central Amphitheatre', startsAt: '2027-02-10T18:00:00.000Z', endsAt: '2027-02-10T22:00:00.000Z',
    timezone: 'Asia/Kolkata', capacity: 500, priceMinor: 49900, currency: 'INR',
  };
  csrfToken = await fetchCsrf(adminAgent);
  const created = await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', csrfToken).send(payload).expect(201);
  eventId = created.body.data.event.id;
  assert.equal(created.body.data.event.slug, 'aurora-campus-fest');
  assert.equal(created.body.data.event.status, 'draft');
  await request(app).get('/api/v1/events/aurora-campus-fest').expect(404);

  csrfToken = await fetchCsrf(adminAgent);
  const published = await adminAgent.post(`/api/v1/admin/events/${eventId}/publish`).set('x-csrf-token', csrfToken).expect(200);
  assert.equal(published.body.data.event.status, 'published');
  await request(app).get('/api/v1/events?limit=10').expect(200).expect(({ body }) => {
    assert.equal(body.data.total, 1);
    assert.equal(body.data.items[0].slug, 'aurora-campus-fest');
  });
  await request(app).get('/api/v1/events/aurora-campus-fest').expect(200);
  await studentAgent.post('/api/v1/events/aurora-campus-fest/register')
    .set('x-csrf-token', await fetchCsrf(studentAgent)).expect(409)
    .expect(({ body }) => assert.equal(body.error.code, 'PAYMENT_REQUIRED'));

  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.patch(`/api/v1/admin/events/${eventId}`).set('x-csrf-token', csrfToken).send({ capacity: 0 })
    .expect(400).expect(({ body }) => assert.equal(body.error.code, 'VALIDATION_ERROR'));
  await adminAgent.get('/api/v1/admin/dashboard').expect(200);
  await adminAgent.get('/api/v1/admin/registrations').expect(200).expect(({ body }) => assert.equal(body.data.total, 0));

  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.post(`/api/v1/admin/events/${eventId}/archive`).set('x-csrf-token', csrfToken).expect(200);
  await request(app).get('/api/v1/events/aurora-campus-fest').expect(404);

  const freeEvent = await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', await fetchCsrf(adminAgent)).send({
    ...payload, title: 'Open Campus Workshop', slug: 'open-campus-workshop', capacity: 1, priceMinor: 0,
  }).expect(201);
  await adminAgent.post(`/api/v1/admin/events/${freeEvent.body.data.event.id}/publish`)
    .set('x-csrf-token', await fetchCsrf(adminAgent)).expect(200);
  await adminAgent.post('/api/v1/events/open-campus-workshop/register')
    .set('x-csrf-token', await fetchCsrf(adminAgent)).expect(403);
  await studentAgent.post('/api/v1/events/open-campus-workshop/register')
    .set('x-csrf-token', await fetchCsrf(studentAgent)).expect(201)
    .expect(({ body }) => { assert.equal(body.data.registration.status, 'confirmed'); assert.ok(body.data.registration.ticketId); });
  await studentAgent.post('/api/v1/events/open-campus-workshop/register')
    .set('x-csrf-token', await fetchCsrf(studentAgent)).expect(409);
  const secondStudent = request.agent(app);
  const secondStudentCsrf = await fetchCsrf(secondStudent);
  const secondStudentSignup = await secondStudent.post('/api/v1/auth/register').set('x-csrf-token', secondStudentCsrf)
    .send({ name: 'Tara Shah', email: 'tara@example.edu', password: 'another-long-test-password' });
  assert.equal(secondStudentSignup.status, 201, JSON.stringify(secondStudentSignup.body));
  await secondStudent.post('/api/v1/events/open-campus-workshop/register')
    .set('x-csrf-token', await fetchCsrf(secondStudent)).expect(409)
    .expect(({ body }) => assert.equal(body.error.code, 'EVENT_FULL'));
  await studentAgent.get('/api/v1/registrations/me').expect(200).expect(({ body }) => {
    assert.equal(body.data.items.length, 1);
    assert.equal(body.data.items[0].event.slug, 'open-campus-workshop');
  });
  const tickets = await studentAgent.get('/api/v1/tickets/me').expect(200);
  assert.equal(tickets.body.data.items.length, 1);
  assert.match(tickets.body.data.items[0].qrCode, /^data:image\/png;base64,/);
  const tokenData = tickets.body.data.items[0].qrCode.split(',')[1];
  assert.ok(tokenData.length > 20);
  const ticketRecord = await Ticket.findOne({ userId: (await User.findOne({ email: 'riya@example.edu' }))._id }).select('+encryptedToken');
  const { decryptTicketToken } = await import('../src/services/ticketTokens.js');
  const rawToken = decryptTicketToken(ticketRecord.encryptedToken, config);
  assert.equal(tickets.body.data.items[0].manualCode, rawToken);
  await studentAgent.get(`/api/v1/tickets/${ticketRecord._id}`).expect(200)
    .expect(({ body }) => assert.equal(body.data.ticket.manualCode, rawToken));
  await adminAgent.post('/api/v1/tickets/verify').set('x-csrf-token', await fetchCsrf(adminAgent)).send({ token: rawToken, eventId: eventId }).expect(409).expect(({ body }) => assert.equal(body.error.code, 'WRONG_EVENT'));
  const freeId = String((await Event.findOne({ slug: 'open-campus-workshop' }))._id);
  const scan = () => adminAgent.post('/api/v1/tickets/verify').set('x-csrf-token', csrfToken).send({ token: rawToken, eventId: freeId });
  const concurrent = await Promise.all([scan(), scan()]);
  assert.deepEqual(concurrent.map((result) => result.status).sort(), [200, 409]);
  assert.equal(concurrent.find((result) => result.status === 409).body.error.code, 'ALREADY_CHECKED_IN');
  await studentAgent.get('/api/v1/tickets/me').expect(200)
    .expect(({ body }) => assert.equal(body.data.items[0].manualCode, rawToken));
  await adminAgent.post('/api/v1/tickets/verify').set('x-csrf-token', await fetchCsrf(adminAgent)).send({ token: 'x'.repeat(43), eventId: freeId }).expect(404).expect(({ body }) => assert.equal(body.error.code, 'INVALID_TICKET'));
});

test('image upload validates file content and serves the saved image', async () => {
  csrfToken = await fetchCsrf(adminAgent);
  const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex');
  const uploaded = await adminAgent.post('/api/v1/admin/uploads/event-image').set('x-csrf-token', csrfToken)
    .attach('image', pngHeader, { filename: 'cover.png', contentType: 'image/png' }).expect(201);
  assert.equal(uploaded.body.data.image.contentType, 'image/png');
  await request(app).get(uploaded.body.data.image.publicUrl).expect(200).expect('content-type', /image\/png/);

  csrfToken = await fetchCsrf(adminAgent);
  await adminAgent.post('/api/v1/admin/uploads/event-image').set('x-csrf-token', csrfToken)
    .attach('image', Buffer.from('not an image'), { filename: 'cover.png', contentType: 'image/png' }).expect(415);
});

test('paid registration reserves capacity and issues a ticket only after provider-confirmed test payment', async () => {
  const payload = {
    title: 'Paid Student Showcase', slug: 'paid-student-showcase', category: 'Academic', description: 'A ticketed student showcase event.', venue: 'Campus Hall',
    startsAt: '2027-02-10T18:00:00.000Z', endsAt: '2027-02-10T22:00:00.000Z', timezone: 'Asia/Kolkata', capacity: 2, priceMinor: 12500, currency: 'INR',
  };
  const event = await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', await fetchCsrf(adminAgent)).send(payload).expect(201);
  await adminAgent.post(`/api/v1/admin/events/${event.body.data.event.id}/publish`).set('x-csrf-token', await fetchCsrf(adminAgent)).expect(200);
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).endsWith('/orders')) return new Response(JSON.stringify({ id: 'order_test_001', amount: 12500, currency: 'INR' }), { status: 200 });
    if (String(url).endsWith('/payments/pay_test_001')) return new Response(JSON.stringify({ id: 'pay_test_001', order_id: 'order_test_001', amount: 12500, currency: 'INR', status: 'captured' }), { status: 200 });
    throw new Error(`Unexpected provider request: ${url}`);
  };
  try {
    const opened = await studentAgent.post('/api/v1/payments/events/paid-student-showcase/register').set('x-csrf-token', await fetchCsrf(studentAgent)).expect(201);
    assert.equal(opened.body.data.registration.status, 'pending_payment');
    const duplicate = await studentAgent.post('/api/v1/payments/events/paid-student-showcase/register').set('x-csrf-token', await fetchCsrf(studentAgent)).expect(200);
    assert.equal(duplicate.body.data.idempotent, true);
    assert.equal(duplicate.body.data.checkout.orderId, opened.body.data.checkout.orderId);
    assert.equal(await Registration.countDocuments({ eventId: event.body.data.event.id }), 1);
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 0);
    await studentAgent.post('/api/v1/payments/razorpay/verify').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ registrationId: opened.body.data.registration.id, razorpay_order_id: 'order_test_001', razorpay_payment_id: 'pay_test_001', razorpay_signature: '0'.repeat(64) }).expect(400);
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 0);
    const signature = createHmac('sha256', config.RAZORPAY_KEY_SECRET).update('order_test_001|pay_test_001').digest('hex');
    const confirmed = await studentAgent.post('/api/v1/payments/razorpay/verify').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ registrationId: opened.body.data.registration.id, razorpay_order_id: 'order_test_001', razorpay_payment_id: 'pay_test_001', razorpay_signature: signature }).expect(200);
    assert.equal(confirmed.body.data.status, 'confirmed');
    assert.ok(confirmed.body.data.ticketId);
    const verifiedAgain = await studentAgent.post('/api/v1/payments/razorpay/verify').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ registrationId: opened.body.data.registration.id, razorpay_order_id: 'order_test_001', razorpay_payment_id: 'pay_test_001', razorpay_signature: signature }).expect(200);
    assert.equal(verifiedAgain.body.data.ticketId, confirmed.body.data.ticketId);
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 1);
    assert.equal((await Registration.findById(opened.body.data.registration.id)).status, 'confirmed');
  } finally { global.fetch = originalFetch; }
});

test('failed payment webhook is idempotent and a later captured event recovers the registration', async () => {
  const payload = { title: 'Retryable Paid Workshop', slug: 'retryable-paid-workshop', category: 'Tech', description: 'A retryable paid workshop.', venue: 'Lab 2', startsAt: '2027-03-10T18:00:00.000Z', endsAt: '2027-03-10T20:00:00.000Z', timezone: 'Asia/Kolkata', capacity: 2, priceMinor: 8500, currency: 'INR' };
  const event = await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', await fetchCsrf(adminAgent)).send(payload).expect(201);
  await adminAgent.post(`/api/v1/admin/events/${event.body.data.event.id}/publish`).set('x-csrf-token', await fetchCsrf(adminAgent)).expect(200);
  const originalFetch = global.fetch;
  let fetchedPaymentStatus = 'failed';
  global.fetch = async (url) => {
    if (String(url).endsWith('/orders')) return new Response(JSON.stringify({ id: 'order_retry_001', amount: 8500, currency: 'INR' }), { status: 200 });
    if (String(url).endsWith('/payments/pay_retry_001')) return new Response(JSON.stringify({ id: 'pay_retry_001', order_id: 'order_retry_001', amount: 8500, currency: 'INR', status: fetchedPaymentStatus, error_code: 'BAD_REQUEST_ERROR' }), { status: 200 });
    throw new Error(`Unexpected provider request: ${url}`);
  };
  try {
    const opened = await studentAgent.post('/api/v1/payments/events/retryable-paid-workshop/register').set('x-csrf-token', await fetchCsrf(studentAgent)).expect(201);
    const registrationId = opened.body.data.registration.id;
    const makeWebhook = (eventId, eventName, paymentId, extras = {}) => {
      const body = JSON.stringify({ event: eventName, payload: { payment: { entity: { id: paymentId, order_id: 'order_retry_001', amount: 8500, currency: 'INR', status: eventName === 'payment.failed' ? 'failed' : 'captured', ...extras } } } });
      const signature = createHmac('sha256', config.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
      return request(app).post('/api/v1/payments/webhooks/razorpay').set('Content-Type', 'application/json').set('x-razorpay-signature', signature).set('x-razorpay-event-id', eventId).send(body);
    };
    const failed = await makeWebhook('evt_retry_failed', 'payment.failed', 'pay_retry_001', { error_code: 'BAD_REQUEST_ERROR' }).expect(200);
    assert.equal(failed.body.received, true);
    await makeWebhook('evt_retry_failed', 'payment.failed', 'pay_retry_001', { error_code: 'BAD_REQUEST_ERROR' }).expect(200);
    let status = await studentAgent.get(`/api/v1/payments/registrations/${registrationId}`).expect(200);
    assert.equal(status.body.data.registration.paymentStatus, 'failed');
    assert.equal(status.body.data.registration.status, 'pending_payment');
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 0);
    fetchedPaymentStatus = 'captured';
    await studentAgent.post('/api/v1/payments/razorpay/failure').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ orderId: 'order_retry_001', paymentId: 'pay_retry_001' }).expect(409).expect(({ body }) => assert.equal(body.error.code, 'PAYMENT_FAILURE_UNVERIFIED'));
    fetchedPaymentStatus = 'failed';
    await studentAgent.post('/api/v1/payments/razorpay/failure').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ orderId: 'order_retry_001', paymentId: 'pay_retry_001' }).expect(200).expect(({ body }) => assert.equal(body.data.status, 'failed'));
    await studentAgent.post('/api/v1/payments/razorpay/failure').set('x-csrf-token', await fetchCsrf(studentAgent)).send({ orderId: 'order_retry_001', paymentId: 'pay_retry_001' }).expect(200);

    const captured = await makeWebhook('evt_retry_captured', 'payment.captured', 'pay_retry_001').expect(200);
    assert.equal(captured.body.received, true);
    await makeWebhook('evt_retry_captured', 'payment.captured', 'pay_retry_001').expect(200);
    status = await studentAgent.get(`/api/v1/payments/registrations/${registrationId}`).expect(200);
    assert.equal(status.body.data.registration.status, 'confirmed');
    assert.equal(status.body.data.registration.paymentStatus, 'captured');
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 1);

    const badBody = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { order_id: 'order_retry_001' } } } });
    await request(app).post('/api/v1/payments/webhooks/razorpay').set('Content-Type', 'application/json').set('x-razorpay-signature', '0'.repeat(64)).set('x-razorpay-event-id', 'evt_invalid_sig').send(badBody).expect(400);
  } finally { global.fetch = originalFetch; }
});

test('checkout cancellation releases the reservation only after provider reports no active payment', async () => {
  const payload = { title: 'Cancellable Paid Workshop', slug: 'cancellable-paid-workshop', category: 'Community', description: 'A cancellable paid workshop.', venue: 'Student Center', startsAt: '2027-04-10T18:00:00.000Z', endsAt: '2027-04-10T20:00:00.000Z', timezone: 'Asia/Kolkata', capacity: 2, priceMinor: 6500, currency: 'INR' };
  const event = await adminAgent.post('/api/v1/admin/events').set('x-csrf-token', await fetchCsrf(adminAgent)).send(payload).expect(201);
  await adminAgent.post(`/api/v1/admin/events/${event.body.data.event.id}/publish`).set('x-csrf-token', await fetchCsrf(adminAgent)).expect(200);
  const originalFetch = global.fetch; let providerHasActivePayment = true;
  global.fetch = async (url) => {
    if (String(url).endsWith('/orders')) return new Response(JSON.stringify({ id: 'order_cancel_001', amount: 6500, currency: 'INR' }), { status: 200 });
    if (String(url).endsWith('/orders/order_cancel_001/payments')) return new Response(JSON.stringify({ items: providerHasActivePayment ? [{ id: 'pay_active', status: 'authorized' }] : [] }), { status: 200 });
    throw new Error(`Unexpected provider request: ${url}`);
  };
  try {
    const opened = await studentAgent.post('/api/v1/payments/events/cancellable-paid-workshop/register').set('x-csrf-token', await fetchCsrf(studentAgent)).expect(201);
    const registrationId = opened.body.data.registration.id;
    await studentAgent.post(`/api/v1/payments/registrations/${registrationId}/cancel`).set('x-csrf-token', await fetchCsrf(studentAgent)).expect(409).expect(({ body }) => assert.equal(body.error.code, 'PAYMENT_PENDING'));
    assert.equal((await Event.findById(event.body.data.event.id)).reservedCount, 1);
    providerHasActivePayment = false;
    await studentAgent.post(`/api/v1/payments/registrations/${registrationId}/cancel`).set('x-csrf-token', await fetchCsrf(studentAgent)).expect(200).expect(({ body }) => assert.equal(body.data.status, 'cancelled'));
    await studentAgent.post(`/api/v1/payments/registrations/${registrationId}/cancel`).set('x-csrf-token', await fetchCsrf(studentAgent)).expect(200).expect(({ body }) => assert.equal(body.data.idempotent, true));
    const registration = await Registration.findById(registrationId).populate('paymentId');
    assert.equal(registration.status, 'cancelled');
    assert.equal(registration.paymentId.status, 'cancelled');
    assert.equal((await Event.findById(event.body.data.event.id)).reservedCount, 0);
    assert.equal(await Ticket.countDocuments({ eventId: event.body.data.event.id }), 0);
  } finally { global.fetch = originalFetch; }
});

test('unmatched API paths use the documented JSON error envelope', async () => {
  await request(app).get('/api/v1/does-not-exist').expect(404).expect(({ body }) => {
    assert.equal(body.data, null);
    assert.equal(body.error.code, 'NOT_FOUND');
  });
});
