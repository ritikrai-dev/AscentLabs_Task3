import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema({
  storageKey: { type: String, required: true, maxlength: 100 },
  publicUrl: { type: String, required: true, maxlength: 300 },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
}, { _id: false });

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  category: { type: String, required: true, enum: ['Culture', 'Tech', 'Community', 'Sports', 'Academic'] },
  description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
  venue: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  timezone: { type: String, required: true, trim: true, maxlength: 80 },
  registrationOpensAt: { type: Date, default: null },
  registrationClosesAt: { type: Date, default: null },
  capacity: { type: Number, required: true, min: 1, max: 100000, validate: Number.isInteger },
  reservedCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  confirmedCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  priceMinor: { type: Number, required: true, min: 0, max: 100000000, validate: Number.isInteger },
  currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
  image: { type: imageSchema, default: null },
  status: { type: String, enum: ['draft', 'published', 'cancelled', 'archived'], default: 'draft', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true, versionKey: 'version' });

eventSchema.index({ status: 1, startsAt: 1 });

export const Event = mongoose.models.Event || mongoose.model('Event', eventSchema);
