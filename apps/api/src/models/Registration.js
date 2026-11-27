import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending_payment', 'confirmed', 'cancelled', 'expired', 'refunded'], default: 'pending_payment', index: true },
  quantity: { type: Number, required: true, min: 1, max: 10, default: 1 },
  amountMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
  currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
  reservationExpiresAt: { type: Date, default: null, index: true },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
  ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', default: null },
}, { timestamps: true, versionKey: false });

registrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });
registrationSchema.index({ eventId: 1, status: 1, createdAt: -1 });

export const Registration = mongoose.models.Registration || mongoose.model('Registration', registrationSchema);
