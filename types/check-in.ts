import type { ObjectId, WithId } from 'mongodb';

export const FUTURE_TOLERANCE_SECONDS = 60;
export const UNDO_WINDOW_SECONDS = 5 * 60 * 60;

export type CheckInProps = {
  userId: ObjectId;
  checkedInAt: number;
  checkedOutAt: number | null;
  createdAt: number;
  updatedAt: number;
};

export type CheckInType = WithId<CheckInProps>;

export type CheckInView = {
  id: string;
  userId: string;
  phone: string;
  checkedInAt: number;
  checkedOutAt: number | null;
};

export type LookupCustomer = {
  phone: string;
  exists: boolean;
  visitCount: number;
  lastVisitAt: number | null;
  hasOpenVisit: boolean;
};

export type ActionError = {
  path: string;
  message: string;
};

export type LookupResult =
  | { success: true; customer: LookupCustomer }
  | { success: false; errors: ActionError[] };

export type VisitResult =
  | { success: true; visit: CheckInView }
  | { success: false; errors: ActionError[] };

export type RemoveResult =
  | { success: true; id: string }
  | { success: false; errors: ActionError[] };
