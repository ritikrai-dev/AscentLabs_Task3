import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { Event } from './models/Event.js';
import { Registration } from './models/Registration.js';
import { Payment } from './models/Payment.js';
import { expirePendingReservations } from './services/expireReservations.js';

const config = loadConfig();
await mongoose.connect(config.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
const app = createApp({ config });
const reservationTimer = setInterval(() => expirePendingReservations({ Event, Registration, Payment }).catch((error) => console.error('Reservation expiry job failed:', error.message)), 60_000);
reservationTimer.unref();
const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`PassEntry API listening on port ${config.PORT} (${config.NODE_ENV}).`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down.`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
