import { newUserSchema } from "@/schemas/user";
import type { ObjectId, WithId } from "mongodb";
import type { z } from "zod";

export type MonthPassType = 'hotdesk_3' | 'hotdesk_5';

export type MonthPassRecord = {
  enabled: boolean;
  type: MonthPassType;
  endDate: string;
  updatedAt: number;
  updatedByUserId: ObjectId;
};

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
  monthPass?: MonthPassRecord;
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