import mongoose from 'mongoose';

const ticketSchema = new mongoose.Schema({
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true, index: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  encryptedToken: { type: String, required: true, select: false },
  status: { type: String, enum: ['valid', 'checked_in', 'revoked'], default: 'valid', index: true },
  issuedAt: { type: Date, required: true },
  checkedInAt: { type: Date, default: null },
  checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

export const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);
