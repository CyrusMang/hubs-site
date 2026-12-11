import type { ActionError } from '@/types/check-in';

export const unknownError = (): ActionError[] => [{ path: '.', message: 'Unknown error' }];

export const issuesFrom = (error: { issues: { path: PropertyKey[]; message: string }[] }): ActionError[] => {
  return error.issues.map((issue) => ({
    path: issue.path.map((part) => String(part)).join('.'),
    message: issue.message,
  }));
};
