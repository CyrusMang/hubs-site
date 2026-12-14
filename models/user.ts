import moment from 'moment';
import { Filter, ObjectId } from 'mongodb';
import { dbend, dbstart, withDb } from '@/utils/mongodb';
import Session from '@/models/session';

import type { 
  UserType,
  AuthenticationMethodType,
  UserNormalizedType,
  UserProps,
  CreateUserInputSchema,
  MonthPassRecord,
} from '@/types/user';

class User {
  data: UserType;
  constructor(data: UserType) {
    this.data = data;
  }
  normalize = async (): Promise<UserNormalizedType> => {
    try {
      return {
        _id: this.data._id.toString(),
        identifiers: this.data.identifiers,
        authenticationMethods: this.data.authenticationMethods ? this.data.authenticationMethods.map(method => ({
          type: method.type,
          expiresAt: method.expiresAt,
        })) : undefined,
        isAdmin: this.data.isAdmin,
        isGuest: this.isGuest(),
        status: this.data.status,
        createdAt: this.data.createdAt,
        updatedAt: this.data.updatedAt,
      }
    } catch (e) {
      throw e;
    }
  }
  addIdentifier = async (type: 'phone' | 'email' | 'google' | 'apple', key: string, verified: boolean): Promise<void> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      await users.updateOne(
        { _id: this.data._id },
        {
          $addToSet: { identifiers: { type, key, verified } },
          ...(type === 'phone' ? { $set: { whatsapp_num: key } } : {}),
        }
      );
      if (this.data.identifiers) {
        this.data.identifiers.push({ type, key, verified });
      } else {
        this.data.identifiers = [{ type, key, verified }];
      }
      if (type === 'phone') {
        this.data.whatsapp_num = key;
      }
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  isGuest = (): boolean => {
    return !this.data.identifiers || this.data.identifiers.length === 0;
  }
  delete = async (): Promise<void> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      if (this.isGuest()) {
        await Session.deleteByUserId(this.data._id);
        await users.deleteOne({ _id: this.data._id });
      } else {
        await users.updateOne(
          { _id: this.data._id },
          { $set: { status: 'deleted' } }
        );
      }
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  authMethod = (type: AuthenticationMethodType) => {
    if (!this.data.authenticationMethods) {
      return null;
    }
    return this.data.authenticationMethods.find(method => method.type === type) || null;
  } 
  static searchByPhoneOrEmail = async (query: string, limit: number = 10): Promise<User[]> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');

      const normalizedQuery = query.trim();
      if (!normalizedQuery) {
        return [];
      }

      const safeLimit = Math.max(1, Math.min(20, limit));
      const escaped = normalizedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const startsWithRegex = new RegExp(`^${escaped}`, 'i');

      const prefixFilter: Filter<UserProps> = {
        identifiers: {
          $elemMatch: {
            type: { $in: ['phone', 'email'] },
            key: startsWithRegex,
          },
        },
      };

      const docs = await users
        .find(prefixFilter)
        .limit(safeLimit)
        .toArray();

      return docs.map((userDoc) => new User(userDoc));
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static findByIdentifierTypes = async (types: ('phone' | 'email' | 'google' | 'apple')[] ): Promise<User[]> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const userDocs = await users.find({ identifiers: { $elemMatch: { type: { $in: types } } } }).toArray();
      return userDocs.map(userDoc => new User(userDoc));
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static findByObjectIds = async (ids: ObjectId[]): Promise<User[]> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const userDocs = await users.find({ _id: { $in: ids } }).toArray();
      return userDocs.map(userDoc => new User(userDoc));
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static getByIdentifier = async (type: 'phone' | 'email' | 'google' | 'apple', key: string): Promise<User | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const userDoc = await users.findOne({ identifiers: { $elemMatch: { type, key } } });
      if (!userDoc) {
        return null;
      }
      return new User(userDoc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static getByObjectId = async (id: ObjectId): Promise<User | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const userDoc = await users.findOne({ _id: id });
      if (!userDoc) {
        return null;
      }
      return new User(userDoc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static createGuestUser = async (): Promise<User> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const now = moment().unix();
      const data: UserProps = {
        status: 'active',
        createdAt: now,
        updatedAt: now
      }
      const userDoc = await users.insertOne(data);
      return new User({
        _id: userDoc.insertedId,
        ...data,
      });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static createWithPhone = async (input: CreateUserInputSchema): Promise<User> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const users = db.collection<UserProps>('users');
      const now = moment().unix();
      const data: UserProps = {
        identifiers: [{
          type: 'phone',
          key: input.phone,
          verified: false,
        }],
        status: 'active',
        createdAt: now,
        updatedAt: now,
      }
      const userDoc = await users.insertOne(data);
      return new User({
        _id: userDoc.insertedId,
        ...data,
      });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static updateMonthPass = async (id: ObjectId, monthPass: MonthPassRecord): Promise<User | null> => {
    return withDb(async (db) => {
      const updated = await db.collection<UserProps>('users').findOneAndUpdate(
        { _id: id, status: { $ne: 'deleted' } },
        { $set: { monthPass, updatedAt: monthPass.updatedAt } },
        { returnDocument: 'after' },
      );
      return updated ? new User(updated) : null;
    });
  }
}

export default User;