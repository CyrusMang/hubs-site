'use client';

import { useActionState } from 'react';
import { adminPhonePasswordLogin } from '@/actions/auth';
import type { FormResponse } from '@/types/common';

const initialState: FormResponse = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(adminPhonePasswordLogin, initialState);
  const phoneError = state.errors?.find((error) => error.path === 'phone')?.message;
  const passwordError = state.errors?.find((error) => error.path === 'password')?.message;
  const formErrors = state.errors?.filter((error) => error.path !== 'phone' && error.path !== 'password') ?? [];

  return (
    <form action={formAction} className="mt-8 space-y-5 text-left">
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-stone-700">
          Phone
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          defaultValue="+852"
          placeholder="+852 9123 4567"
          className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 outline-none ring-amber-700/30 placeholder:text-stone-400 focus:ring-2"
        />
        {phoneError ? <p className="mt-1.5 text-sm text-red-700">{phoneError}</p> : null}
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-stone-700">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={6}
          className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 outline-none ring-amber-700/30 focus:ring-2"
        />
        {passwordError ? <p className="mt-1.5 text-sm text-red-700">{passwordError}</p> : null}
      </div>
      {formErrors.length > 0 ? (
        <div aria-live="polite" className="space-y-1">
          {formErrors.map((error) => (
            <p key={`${error.path}:${error.message}`} className="text-sm text-red-700">
              {error.message}
            </p>
          ))}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
