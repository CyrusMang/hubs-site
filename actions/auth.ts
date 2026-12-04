'use server';
import { getNestedFormData } from "@/utils/get-nested-formdata";
import { phonePasswordLoginSchema } from '@/schemas/auth';
import User from "@/models/user";
import { clearSessionCookie, createSessionCookie, getSessionCookie } from "@/auth/session-cookie";
import { verify } from '@node-rs/argon2';
import { redirect } from 'next/navigation';
import type { FormResponse } from '@/types/common';

export const adminPhonePasswordLogin = async (prevState: FormResponse, formData: FormData): Promise<FormResponse> => {
  const validation = phonePasswordLoginSchema.safeParse(getNestedFormData(formData));
  if (!validation.success) {
    return {
      success: false,
      errors: validation.error.issues.map(i => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    }
  }
  let loggedIn = false;
  try {
    const user = await User.getByIdentifier('phone', validation.data.phone);
    if (user) {
      if (!user || !user.data.isAdmin) {
        return {
          success: false,
          errors: [{
            path: '.',
            message: 'Invalid admin credentials',
          }],
        }
      }
      const password = user.authMethod('password');
      if (password) {
        const validPassword = await verify(password.key, validation.data.password, {
            memoryCost: 19456,
            timeCost: 2,
            outputLen: 32,
            parallelism: 1
        });
        if (validPassword) {
          await createSessionCookie(user);
          loggedIn = true;
        }
      }
    }
    if (!loggedIn) {
      return {
        success: false,
        errors: [{
          path: '.',
          message: 'Invalid phone/email or password',
        }],
      }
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
  redirect('/admin');
};

export const logout = async () => {
  try {
    const { user } = await getSessionCookie();
    if (!user) {
      throw new Error('User not authenticated');
    }
    if (user.isGuest()) {
      throw new Error('Guest user cannot logout');
    }
    await clearSessionCookie();
  } catch (e) {
    console.error(e);
    throw new Error('Something went wrong, please check server logs');
  }
}