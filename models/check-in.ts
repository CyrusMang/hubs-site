import moment from 'moment';
import { ObjectId } from 'mongodb';
import { dbend, dbstart } from '@/utils/mongodb';
import type { CheckInProps, CheckInType } from '@/types/check-in';

class CheckIn {
  data: CheckInType;
  constructor(data: CheckInType) {
    this.data = data;
  }
  static list = async (): Promise<CheckIn[]> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const docs = await checkins.find({}).toArray();
      return docs.map((doc) => new CheckIn(doc));
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static getById = async (id: ObjectId): Promise<CheckIn | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const doc = await checkins.findOne({ _id: id });
      if (!doc) {
        return null;
      }
      return new CheckIn(doc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static countByUserId = async (userId: ObjectId): Promise<number> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      return await checkins.countDocuments({ userId });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static latestByUserId = async (userId: ObjectId): Promise<number | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const docs = await checkins.find({ userId }).sort({ checkedInAt: -1 }).limit(1).toArray();
      return docs[0]?.checkedInAt ?? null;
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static findOpenByUserId = async (userId: ObjectId): Promise<CheckIn | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const doc = await checkins.findOne({ userId, checkedOutAt: null });
      if (!doc) {
        return null;
      }
      return new CheckIn(doc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static create = async (userId: ObjectId, checkedInAt: number): Promise<CheckIn> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const data: CheckInProps = {
        userId,
        checkedInAt,
        checkedOutAt: null,
        createdAt: now,
        updatedAt: now,
      };
      const doc = await checkins.insertOne(data);
      return new CheckIn({
        _id: doc.insertedId,
        ...data,
      });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static checkout = async (id: ObjectId, checkedOutAt: number): Promise<CheckIn | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const result = await checkins.updateOne(
        { _id: id, checkedOutAt: null },
        { $set: { checkedOutAt, updatedAt: now } },
      );
      if (result.matchedCount !== 1) {
        return null;
      }
      const doc = await checkins.findOne({ _id: id });
      if (!doc) {
        return null;
      }
      return new CheckIn(doc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static deleteOpen = async (id: ObjectId): Promise<boolean> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const result = await checkins.deleteOne({ _id: id, checkedOutAt: null });
      return result.deletedCount === 1;
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static undoCheckout = async (id: ObjectId, oldestAllowed: number): Promise<CheckIn | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const checkins = db.collection<CheckInProps>('checkins');
      const now = moment().unix();
      const result = await checkins.updateOne(
        { _id: id, checkedOutAt: { $gte: oldestAllowed } },
        { $set: { checkedOutAt: null, updatedAt: now } },
      );
      if (result.matchedCount !== 1) {
        return null;
      }
      const doc = await checkins.findOne({ _id: id });
      if (!doc) {
        return null;
      }
      return new CheckIn(doc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
}

export default CheckIn;
