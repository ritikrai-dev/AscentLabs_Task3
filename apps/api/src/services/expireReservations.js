export async function expirePendingReservations({ Event, Registration, Payment }, now = new Date()) {
  const due = await Registration.find({ status: 'pending_payment', reservationExpiresAt: { $lte: now } }).select('_id eventId paymentId').limit(100).lean();
  let expired = 0;
  for (const row of due) {
    const session = await Registration.startSession();
    try {
      await session.withTransaction(async () => {
        const changed = await Registration.findOneAndUpdate({ _id: row._id, status: 'pending_payment', reservationExpiresAt: { $lte: now } }, { $set: { status: 'expired' } }, { returnDocument: 'after', session });
        if (!changed) return;
        await Event.updateOne({ _id: row.eventId, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1 } }, { session });
        if (row.paymentId) await Payment.updateOne({ _id: row.paymentId, status: { $in: ['created', 'authorized'] } }, { $set: { status: 'failed', failureCode: 'RESERVATION_EXPIRED' } }, { session });
        expired += 1;
      });
    } finally { await session.endSession(); }
  }
  return expired;
}
