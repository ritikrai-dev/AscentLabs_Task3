import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true, index: true },
  provider: { type: String, required: true, trim: true, maxlength: 40 },
  providerOrderId: { type: String, required: true, trim: true, maxlength: 120 },
  providerPaymentId: { type: String, default: null, trim: true, maxlength: 120 },
  amountMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
  currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
  status: { type: String, enum: ['created', 'authorized', 'captured', 'failed', 'cancelled', 'refunded'], default: 'created', index: true },
  signatureVerifiedAt: { type: Date, default: null },
  webhookEventIds: { type: [String], default: [] },
  failureCode: { type: String, default: null, maxlength: 100 },
}, { timestamps: true, versionKey: false });

paymentSchema.index({ provider: 1, providerOrderId: 1 }, { unique: true });
paymentSchema.index({ provider: 1, providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: 'string' } } });

export const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
