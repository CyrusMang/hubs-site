import { MongoClient, type Db } from "mongodb";

export const client = new MongoClient(process.env.MONGODB_CONNECTION_STRING!);

const threads: string[] = [];

export const dbstart = async (dbname=process.env.MONGODB_DEFAULT_DB) => {
  try {
    if (threads.length === 0) {
      await client.connect();
    }
    const threadid = Math.random().toString(36).substring(7);
    threads.push(threadid);
    return [client.db(dbname), threadid, client] as const;
  } catch (e) {
    throw e;
  }
}

export const dbend = (threasid: string) => {
  const index = threads.indexOf(threasid);
  if (index > -1) {
    threads.splice(index, 1);
  }
}

export async function withDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  let threadid: string | null = null;
  try {
    const [db, tid] = await dbstart();
    threadid = tid;
    return await fn(db);
  } finally {
    if (threadid) dbend(threadid);
  }
}

export const closedb = async () => {
  try {
    if (threads.length > 0) {
      return;
    }
    await client.close();
  } catch (e) {
    throw e;
  }
}