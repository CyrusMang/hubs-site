import type Session from "@/models/session";
import type User from "@/models/user";

export type SessionValidationResult =
	| { session: Session; user: User }
	| { session: null; user: null };