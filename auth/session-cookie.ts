import 'server-only';

import { cookies } from "next/headers";
import { validateSessionToken, generateSessionToken } from "@/auth/core";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { sha256 } from "@oslojs/crypto/sha2";
import User from "@/models/user";
import Session from "@/models/session";

const cookieoptions = {
  secure: process.env.NODE_ENV !== 'development',
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
} as const;

export const getSessionCookie = async () => {
  const cookieStore = await cookies();
  try {
    const sessionCookie = cookieStore.get("session");
    if (!sessionCookie) {
      return { session: null, user: null };
    }
    const { session, user } = await validateSessionToken(sessionCookie!.value);
    try {
      if (session === null) {
        cookieStore.set('session', '', {
          ...cookieoptions,
          maxAge: 0,
        });
        throw new Error("No session token");
      }
      cookieStore.set('session', sessionCookie!.value, {
        ...cookieoptions,
        expires: session.expireDate(),
      });
    } catch {}
    return { session, user };
  } catch (e) {
    console.error(e);
    throw new Error('Failed to get session cookie');
  }
};

export const createSessionCookie = async (user: User) => {
  const cookieStore = await cookies();
  try {
    const token = generateSessionToken();
    const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
    const session = await Session.create(sessionId, user);
    cookieStore.set('session', token, {
      ...cookieoptions,
      expires: session.expireDate(),
    })
    return { session, user };
  } catch (e) {
    console.error(e);
    throw new Error('Failed to create session cookie');
  }
};

export const clearSessionCookie = async () => {
  const cookieStore = await cookies();
  try {
    const sessionCookie = cookieStore.get("session");
    if (sessionCookie) {
      const { session } = await validateSessionToken(sessionCookie!.value);
      if (session) {
        await session.delete();
      }
    }
    cookieStore.set('session', '', {
      ...cookieoptions,
      maxAge: 0,
    });
  } catch (e) {
    console.error(e);
    throw new Error('Failed to clear session cookie');
  }
}