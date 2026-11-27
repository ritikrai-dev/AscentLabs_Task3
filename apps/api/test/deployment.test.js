import assert from 'node:assert/strict';
import test from 'node:test';
import session from 'express-session';
import request from 'supertest';
import { createApp } from '../src/app.js';

const emptyModel = { db: { readyState: 1 } };
const config = {
  NODE_ENV: 'production',
  PORT: 10000,
  APP_ORIGIN: 'https://passentry-test.onrender.com',
  MONGODB_URI: 'mongodb+srv://test.invalid/passentry',
  SESSION_SECRET: 'test-only-session-secret-that-is-long-enough',
  COOKIE_SECURE: true,
  SESSION_MAX_AGE_MS: 86400000,
  STORAGE_PROVIDER: 'cloudinary',
  CLOUDINARY_URL: 'cloudinary://test:test@test',
  UPLOAD_DIR: 'unused-in-test',
  TICKET_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  RAZORPAY_KEY_ID: 'rzp_test_placeholder',
  RAZORPAY_KEY_SECRET: 'test-placeholder',
  RAZORPAY_WEBHOOK_SECRET: 'test-placeholder',
};

function createProductionApp() {
  return createApp({
    config,
    sessionStore: new session.MemoryStore(),
    storage: { async save() { throw new Error('Not used in this test.'); } },
    models: { User: emptyModel, Event: emptyModel, Registration: emptyModel, Payment: emptyModel, Ticket: emptyModel },
  });
}

test('production app serves the React build and nested routes at one origin', async () => {
  const app = createProductionApp();
  const home = await request(app).get('/').expect(200).expect('Content-Type', /html/);
  assert.match(home.text, /PassEntry|root/);
  const nested = await request(app).get('/my-tickets').set('Accept', 'text/html').expect(200).expect('Content-Type', /html/);
  assert.equal(nested.text, home.text);
});

test('production health routes and browser security policy are available', async () => {
  const app = createProductionApp();
  await request(app).get('/api/v1/health/live').expect(200).expect(({ body }) => assert.equal(body.data.status, 'ok'));
  await request(app).get('/api/v1/health/ready').expect(200).expect(({ body }) => assert.equal(body.data.status, 'ready'));
  const response = await request(app).get('/').expect(200);
  assert.match(response.headers['content-security-policy'], /https:\/\/checkout\.razorpay\.com/);
  assert.match(response.headers['content-security-policy'], /https:\/\/res\.cloudinary\.com/);
});

test('missing asset paths do not return the React app as JavaScript', async () => {
  const app = createProductionApp();
  await request(app).get('/assets/missing.js').expect(404).expect(({ body }) => assert.ok(body.error));
});
