import { withDb } from '@/utils/mongodb';

let pending: Promise<void> | null = null;

const createIndexes = async (): Promise<void> => {
  await withDb(async (db) => {
    const checkins = db.collection('checkins');
    await checkins.createIndex({ userId: 1, checkedInAt: -1 });
    await checkins.createIndex({ checkedOutAt: 1 });
    await checkins.createIndex({ 'payment.status': 1, checkedOutAt: -1 });
    await checkins.createIndex({ 'payment.paidAt': 1, 'payment.method': 1 });
    await checkins.createIndex({ 'receipt.publicToken': 1 }, { unique: true, sparse: true });
    await checkins.createIndex({ 'receipt.number': 1 }, { unique: true, sparse: true });
    await db.collection('users').createIndex({ 'identifiers.type': 1, 'identifiers.key': 1 });
  });
};

export const ensureIndexes = (): Promise<void> => {
  if (!pending) {
    pending = createIndexes().catch((error: unknown) => {
      pending = null;
      console.error('Could not ensure MongoDB indexes', error);
    });
  }
  return pending;
};
