import moment from 'moment';
import type { ObjectId, WithId } from 'mongodb';
import { ensureIndexes } from '@/models/indexes';
import { DEFAULT_PRICING_RULES, FPS_PHONE_PROXY, type PricingHistoryEntry, type PricingRules, type PricingSettings } from '@/types/pricing';
import { withDb } from '@/utils/mongodb';

type PricingHistoryDoc = WithId<PricingHistoryEntry>;

const currentId = 'current' as const;

class Pricing {
  static getCurrent = async (): Promise<PricingSettings> => {
    await ensureIndexes();
    return withDb(async (db) => {
      const settings = db.collection<PricingSettings>('pricingSettings');
      const existing = await settings.findOne({ _id: currentId });
      if (existing) {
        return existing;
      }
      const now = moment().unix();
      const doc: PricingSettings = {
        _id: currentId,
        ...DEFAULT_PRICING_RULES,
        fpsPhoneProxy: FPS_PHONE_PROXY,
        updatedAt: now,
        updatedByUserId: null,
      };
      try {
        await settings.insertOne(doc);
        await db.collection<PricingHistoryEntry>('pricingHistory').insertOne({
          effectiveFrom: now,
          changedAt: now,
          changedByUserId: null,
          note: 'Starting prices',
          snapshot: { ...DEFAULT_PRICING_RULES },
        });
      } catch (error) {
        const again = await settings.findOne({ _id: currentId });
        if (again) {
          return again;
        }
        throw error;
      }
      return doc;
    });
  };

  static update = async (
    rules: PricingRules,
    changedByUserId: ObjectId,
    note: string,
  ): Promise<PricingSettings | null> => {
    await ensureIndexes();
    return withDb(async (db) => {
      const settings = db.collection<PricingSettings>('pricingSettings');
      const current = await settings.findOne({ _id: currentId });
      const now = moment().unix();
      const nextVersion = (current?.version ?? 0) + 1;
      const updated = await settings.findOneAndUpdate(
        current ? { _id: currentId, version: current.version } : { _id: currentId },
        {
          $set: {
            ...rules,
            version: nextVersion,
            fpsPhoneProxy: FPS_PHONE_PROXY,
            updatedAt: now,
            updatedByUserId: changedByUserId,
          },
        },
        { upsert: !current, returnDocument: 'after' },
      );
      if (!updated || updated.version !== nextVersion) {
        return null;
      }
      await db.collection<PricingHistoryEntry>('pricingHistory').insertOne({
        effectiveFrom: now,
        changedAt: now,
        changedByUserId,
        note,
        snapshot: { ...rules, version: nextVersion },
      });
      return updated;
    });
  };

  static listHistory = async (): Promise<PricingHistoryDoc[]> => {
    return withDb(async (db) => {
      return db.collection<PricingHistoryEntry>('pricingHistory')
        .find({})
        .sort({ changedAt: -1 })
        .limit(50)
        .toArray();
    });
  };
}

export default Pricing;
