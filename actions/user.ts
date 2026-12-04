 'use server';

import { getSessionCookie } from "@/auth/session-cookie";
import User from "@/models/user";
import { newUserSchema } from "@/schemas/user";
import type { FormResponse } from '@/types/common';
import type { UserNormalizedType } from "@/types/user";
import { getNestedFormData } from "@/utils/get-nested-formdata";

type FormState = FormResponse & {
  normalizedUser?: UserNormalizedType;
};

export const userCreate = async (prevState: FormState, formData: FormData): Promise<FormState> => {
  const validation = newUserSchema.safeParse(getNestedFormData(formData));
  if (!validation.success) {
    console.error('userCreate: validation failed', validation.error.issues);
    return {
      success: false,
      errors: validation.error.issues.map(i => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    }
  }
  try {
    const { user } = await getSessionCookie();
    if (!user || !user.data.isAdmin) {
      throw new Error('Unauthorized');
    }
    const newuser = await User.createWithPhone(validation.data);
    const normalized = await newuser.normalize();
    return {
      success: true,
      normalizedUser: normalized,
    }
  } catch (e) {
    console.error(e);
    return {
      success: false,
      errors: [{
        path: '.',
        message: 'Unknown error',
      }],
    }
  }
};