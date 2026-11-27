import argon2 from 'argon2';
import mongoose from 'mongoose';
import { loadConfig } from '../config.js';
import { User } from '../models/User.js';

const config = loadConfig();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const name = process.env.ADMIN_NAME?.trim();
const password = process.env.ADMIN_PASSWORD;
if (!email || !name || !password || password.length < 12) {
  throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters in the environment.');
}

await mongoose.connect(config.MONGODB_URI);
try {
  const exists = await User.exists({ email });
  if (exists) throw new Error('An account with ADMIN_EMAIL already exists; no change was made.');
  await User.create({ name, email, role: 'admin', passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }) });
  console.log(`Admin account created for ${email}.`);
} finally {
  await mongoose.disconnect();
}
