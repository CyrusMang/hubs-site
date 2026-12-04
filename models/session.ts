import { ObjectId } from "mongodb";
import { dbstart, dbend } from "@/utils/mongodb";
import User from "@/models/user";
import moment from "moment";
import { SessionNormalizedProps, SessionProps, SessionType } from "@/types/session";

const lifetime = 15778463; // 6 months in seconds 

class Session {
  data : SessionType;
  constructor(data: SessionType) {
    this.data = data;
  }
  normalize = (): SessionNormalizedProps => {
    return {
      sessionId: this.data.sessionId,
      expiresAt: this.data.expiresAt,
    }
  }
  isHalfTimeBeforeExpiration = (): boolean => {
    const halfTime = this.data.expiresAt - (lifetime / 2);
    return halfTime < moment().unix();
  }
  expireDate = (): Date => {
    return moment.unix(this.data.expiresAt).toDate();
  }
  isExpired = (): boolean => {
    return this.data.expiresAt < moment().unix();
  }
  user = async (): Promise<User> => {
    try {
      const user = await User.getByObjectId(this.data.userId);
      if (!user) {
        throw new Error('Session does not have a user');
      }
      return user;
    } catch (e) {
      throw e;
    }
  }
  extend = async (): Promise<void> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const expiresAt = moment().unix() + lifetime;
      const sessions = db.collection('sessions');
      await sessions.updateOne({ sessionId: this.data.sessionId }, { $set: { expiresAt: expiresAt } });
      this.data.expiresAt = expiresAt;
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  delete = async (): Promise<void> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const sessions = db.collection('sessions');
      await sessions.deleteOne({ sessionId: this.data.sessionId });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static findBySessionId = async (sessionId: string): Promise<Session | null> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const sessions = db.collection('sessions');
      const sessionDoc = await sessions.findOne<Session['data']>({ sessionId: sessionId });
      if (!sessionDoc) {
        return null;
      }
      return new Session(sessionDoc);
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static deleteByUserId = async (userId: ObjectId): Promise<void> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const sessions = db.collection('sessions');
      await sessions.deleteMany({ userId: userId });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
  static create = async (sessionId: string, user: User): Promise<Session> => {
    let threadid = null;
    try {
      const [db, tid] = await dbstart();
      threadid = tid;
      const session: SessionProps = {
        sessionId: sessionId,
        userId: user.data._id,
        expiresAt: moment().unix() + lifetime,
      };
      const sessions = db.collection<SessionProps>('sessions');
      const sessionDoc = await sessions.insertOne(session);
      return new Session({
        _id: sessionDoc.insertedId,
        ...session
      });
    } catch (e) {
      throw e;
    } finally {
      if (threadid) dbend(threadid);
    }
  }
}

export default Session;