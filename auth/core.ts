import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from "@oslojs/encoding";
import { sha256 } from "@oslojs/crypto/sha2";
import Session from "@/models/session";
import type { SessionValidationResult } from "@/types/auth";

export const generateSessionToken = (): string => {
	const bytes = new Uint8Array(20);
	crypto.getRandomValues(bytes);
	const token = encodeBase32LowerCaseNoPadding(bytes);
	return token;
}

export const validateSessionToken = async (token: string): Promise<SessionValidationResult> => {
  try {
    const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
    const session = await Session.findBySessionId(sessionId);
    if (!session) {
      return { session: null, user: null };
    }
    const user = await session.user();
    if (session.isExpired()) {
      await session.delete();
      return { session: null, user: null };
    }
    if (session.isHalfTimeBeforeExpiration()) {
      await session.extend();
    }
    return { session, user };
  } catch (e) {
    throw e;
  }
};