import moment from 'moment';
import { ObjectId } from 'mongodb';
import { ensureIndexes } from '@/models/indexes';
import type { PaymentMethod, BillingRecord, PaymentRecord, ReceiptRecord } from '@/types/billing';
import type { CheckInProps, CheckInType, ManualSkip } from '@/types/check-in';
import { formatReceiptNumber } from '@/utils/receipt';
import { withDb } from '@/utils/mongodb';

const notVoided = { voidedAt: null };

class CheckIn {
  data: CheckInType;
  constructor(data: CheckInType) {
    this.data = data;
  }

  static listForBoard = async (): Promise<CheckIn[]> => {
    await ensureIndexes();
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const since = moment().unix() - 90 * 24 * 60 * 60;
      const [open, recent] = await Promise.all([
        checkins.find({ checkedOutAt: null, ...notVoided }).toArray(),
        checkins.find({
          $or: [
            { ...notVoided, 'payment.status': 'unpaid', 'billing.chargeSkipped': { $ne: true } },
            { checkedOutAt: { $gte: since } },
            { voidedAt: { $gte: since } },
          ],
        }).sort({ checkedInAt: -1 }).limit(400).toArray(),
      ]);
      const byId = new Map<string, CheckInType>();
      for (const doc of [...open, ...recent]) {
        byId.set(doc._id.toString(), doc);
      }
      return [...byId.values()].map((doc) => new CheckIn(doc));
    });
  };

  static getById = async (id: ObjectId): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const doc = await db.collection<CheckInProps>('checkins').findOne({ _id: id });
      return doc ? new CheckIn(doc) : null;
    });
  };

  static findByReceiptToken = async (token: string): Promise<CheckIn | null> => {
    await ensureIndexes();
    return withDb(async (db) => {
      const doc = await db.collection<CheckInProps>('checkins').findOne({ 'receipt.publicToken': token });
      return doc ? new CheckIn(doc) : null;
    });
  };

  static countByUserId = async (userId: ObjectId): Promise<number> => {
    return withDb(async (db) => {
      return db.collection<CheckInProps>('checkins').countDocuments({ userId, ...notVoided });
    });
  };

  static latestByUserId = async (userId: ObjectId): Promise<number | null> => {
    return withDb(async (db) => {
      const docs = await db.collection<CheckInProps>('checkins')
        .find({ userId, ...notVoided })
        .sort({ checkedInAt: -1 })
        .limit(1)
        .toArray();
      return docs[0]?.checkedInAt ?? null;
    });
  };

  static findOpenByUserId = async (userId: ObjectId): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const doc = await db.collection<CheckInProps>('checkins').findOne({ userId, checkedOutAt: null, ...notVoided });
      return doc ? new CheckIn(doc) : null;
    });
  };

  static listCheckInsInRange = async (
    userIds: ObjectId[],
    start: number,
    end: number,
  ): Promise<{ userId: ObjectId; checkedInAt: number }[]> => {
    if (userIds.length === 0) {
      return [];
    }
    return withDb(async (db) => {
      const docs = await db.collection<CheckInProps>('checkins').find(
        {
          userId: { $in: userIds },
          checkedInAt: { $gte: start, $lt: end },
          ...notVoided,
        },
        { projection: { userId: 1, checkedInAt: 1 } },
      ).toArray();
      return docs.map((doc) => ({ userId: doc.userId, checkedInAt: doc.checkedInAt }));
    });
  };

  static listPaymentsBetween = async (start: number, end: number): Promise<CheckIn[]> => {
    return withDb(async (db) => {
      const docs = await db.collection<CheckInProps>('checkins').find({
        ...notVoided,
        'payment.status': { $in: ['paid', 'refunded'] },
        'payment.paidAt': { $gte: start, $lt: end },
        'billing.chargeSkipped': { $ne: true },
      }).sort({ 'payment.paidAt': -1 }).toArray();
      return docs.map((doc) => new CheckIn(doc));
    });
  };

  static listRefundsBetween = async (start: number, end: number): Promise<CheckIn[]> => {
    return withDb(async (db) => {
      const docs = await db.collection<CheckInProps>('checkins').find({
        ...notVoided,
        'payment.status': 'refunded',
        'payment.refundedAt': { $gte: start, $lt: end },
      }).sort({ 'payment.refundedAt': -1 }).toArray();
      return docs.map((doc) => new CheckIn(doc));
    });
  };

  static create = async (userId: ObjectId, checkedInAt: number, manualSkip: ManualSkip | null = null): Promise<CheckIn> => {
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const data: CheckInProps = {
        userId,
        checkedInAt,
        checkedOutAt: null,
        createdAt: now,
        updatedAt: now,
        ...(manualSkip ? { manualSkip } : {}),
      };
      const doc = await checkins.insertOne(data);
      return new CheckIn({ _id: doc.insertedId, ...data });
    });
  };

  static nextReceiptNumber = async (year: number): Promise<string> => {
    await ensureIndexes();
    return withDb(async (db) => {
      const counters = db.collection<{ _id: string; seq: number }>('receiptCounters');
      const doc = await counters.findOneAndUpdate(
        { _id: String(year) },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' },
      );
      if (!doc) {
        throw new Error('Could not allocate a receipt number');
      }
      return formatReceiptNumber(year, doc.seq);
    });
  };

  static settleCheckout = async (
    id: ObjectId,
    checkedOutAt: number,
    billing: BillingRecord,
    payment: PaymentRecord,
    receipt: ReceiptRecord | null,
  ): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const updated = await checkins.findOneAndUpdate(
        { _id: id, checkedOutAt: null, ...notVoided },
        {
          $set: {
            checkedOutAt,
            billing,
            payment,
            ...(receipt ? { receipt } : {}),
            updatedAt: now,
          },
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };

  static updateAmountDue = async (id: ObjectId, amountDueCents: number, reason: string | null): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const updated = await checkins.findOneAndUpdate(
        {
          _id: id,
          checkedOutAt: { $ne: null },
          ...notVoided,
          'payment.status': 'unpaid',
          'billing.chargeSkipped': { $ne: true },
        },
        {
          $set: {
            'billing.amountDueCents': amountDueCents,
            updatedAt: now,
            ...(reason ? { 'billing.amountOverrideReason': reason } : {}),
          },
          ...(reason ? {} : { $unset: { 'billing.amountOverrideReason': '' } }),
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };

  static recordPayment = async (
    id: ObjectId,
    input: {
      method: PaymentMethod;
      amountPaidCents: number;
      note: string;
      paidAt: number;
      recordedByUserId: ObjectId;
      receipt: ReceiptRecord;
    },
  ): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const updated = await checkins.findOneAndUpdate(
        {
          _id: id,
          checkedOutAt: { $ne: null },
          ...notVoided,
          'payment.status': 'unpaid',
          'billing.chargeSkipped': { $ne: true },
        },
        {
          $set: {
            'billing.amountPaidCents': input.amountPaidCents,
            'payment.method': input.method,
            'payment.status': 'paid',
            'payment.paidAt': input.paidAt,
            'payment.recordedByUserId': input.recordedByUserId,
            ...(input.note ? { 'payment.note': input.note } : {}),
            receipt: input.receipt,
            updatedAt: input.paidAt,
          },
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };

  static refundVisit = async (
    id: ObjectId,
    input: { at: number; by: ObjectId; reason: string },
  ): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const updated = await db.collection<CheckInProps>('checkins').findOneAndUpdate(
        {
          _id: id,
          ...notVoided,
          'payment.status': 'paid',
          'billing.chargeSkipped': { $ne: true },
        },
        {
          $set: {
            'payment.status': 'refunded',
            'payment.refundedAt': input.at,
            'payment.refundedByUserId': input.by,
            'payment.refundReason': input.reason,
            updatedAt: input.at,
          },
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };

  static voidVisit = async (
    id: ObjectId,
    input: { at: number; by: ObjectId; reason: string },
  ): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const updated = await db.collection<CheckInProps>('checkins').findOneAndUpdate(
        { _id: id, ...notVoided },
        {
          $set: {
            voidedAt: input.at,
            voidedByUserId: input.by,
            voidReason: input.reason,
            'payment.status': 'void',
            updatedAt: input.at,
          },
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };

  static undoCheckout = async (id: ObjectId, oldestAllowed: number): Promise<CheckIn | null> => {
    return withDb(async (db) => {
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const updated = await checkins.findOneAndUpdate(
        {
          _id: id,
          checkedOutAt: { $gte: oldestAllowed },
          ...notVoided,
          'payment.status': { $nin: ['paid', 'refunded', 'void'] },
        },
        {
          $set: { checkedOutAt: null, updatedAt: now },
          $unset: { billing: '', payment: '', receipt: '' },
        },
        { returnDocument: 'after' },
      );
      return updated ? new CheckIn(updated) : null;
    });
  };
}

export default CheckIn;
