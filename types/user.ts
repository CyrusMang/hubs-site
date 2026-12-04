import { newUserSchema } from "@/schemas/user";
import type { WithId } from "mongodb";
import type { z } from "zod";

export type UserType = WithId<UserProps>;

export type CreateUserInputSchema = z.infer<typeof newUserSchema>;

export type UserProps = {
  identifiers?: {
    type: IdentifierType;
    key: string;
    verified: boolean;
  }[];
  authenticationMethods?: {
    type: AuthenticationMethodType;
    key: string;
    expiresAt?: number;
  }[];
  whatsapp_num?: string;
  isAdmin?: boolean;
  status: 'active' | 'deleted';
  createdAt: number;
  updatedAt: number;
}

export type IdentifierType = 'phone' | 'email' | 'google' | 'apple';
export type AuthenticationMethodType = 'password' | 'otp';

export type UserNormalizedType = {
  _id: string;
  identifiers?: {
    type: IdentifierType;
    key: string;
    verified: boolean;
  }[];
  authenticationMethods?: {
    type: AuthenticationMethodType;
    expiresAt?: number;
  }[];
  isAdmin?: boolean;
  isGuest?: boolean;
  status: 'active' | 'deleted';
  createdAt: number;
  updatedAt: number;
}