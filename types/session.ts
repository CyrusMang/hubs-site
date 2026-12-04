import type { ObjectId, WithId } from "mongodb";

export type SessionType = WithId<SessionProps>;

export type SessionProps = {
	sessionId: string;
	userId: ObjectId;
	expiresAt: number;
}

export type SessionNormalizedProps = {
	sessionId: string;
	expiresAt: number;
}