// app/ui/signup-form.tsx

'use client';

import { ubuntu, Button, IconInput, useHorizontalLayout, AtSymbolIcon, KeyIcon, ExclamationCircleIcon, UserIcon } from '@iam/ui';
import { useActionState, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { register, type RegisterResult } from '@/app/lib/actions/register';

interface SignupFormProps {
  onToggleMode?: () => void;
  onCancel?: () => void;
  callbackUrl?: string;
  dark?: boolean;
}

export default function SignupForm({ onToggleMode, onCancel, callbackUrl: propCallbackUrl, dark = false }: SignupFormProps = {}) {
  const isLandscape = useHorizontalLayout() === true;
  const searchParams = useSearchParams();
  const callbackUrl = propCallbackUrl || searchParams.get('callbackUrl') || '/';
  const inviteToken = searchParams.get('invite') || '';
  const inviteEmail = searchParams.get('email') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const [state, formAction, isPending] = useActionState<RegisterResult, FormData>(
    async (_prevState, formData) => {
      if (password !== confirmPassword) {
        return { error: 'Passwords do not match' };
      }
      return await register(formData);
    },
    undefined
  );

  useEffect(() => {
    if (confirmPassword && password !== confirmPassword) {
      setPasswordError('Passwords do not match');
    } else {
      setPasswordError(undefined);
    }
  }, [password, confirmPassword]);

  if (state && 'success' in state) {
    return (
      <div className={dark ? 'flex-1' : 'flex-1 rounded-lg bg-gray-50 px-4 py-6'}>
        <h1 className={`${ubuntu.className} mb-3 text-2xl ${dark ? 'text-white' : 'text-gray-900'}`}>
          Check your email
        </h1>
        <p className={`text-sm ${dark ? 'text-white/70' : 'text-gray-700'}`}>
          We sent a verification link to your email address. Click the link to activate your account, then sign in.
        </p>
        <p className={`mt-3 text-xs ${dark ? 'text-white/40' : 'text-gray-500'}`}>
          The link expires in 24 hours. Check your spam folder if you don&apos;t see it.
        </p>
        {onToggleMode && (
          <div className={`mt-4 text-center text-sm ${dark ? 'text-white/60' : 'text-gray-600'}`}>
            <button
              type='button'
              onClick={onToggleMode}
              className={dark ? 'text-blue-300 hover:text-blue-200 font-medium underline' : 'text-blue-600 hover:text-blue-500 font-medium underline'}
            >
              Back to sign in
            </button>
          </div>
        )}
      </div>
    );
  }

  const errorMessage = state && 'error' in state ? state.error : undefined;

  const labelClass = dark
    ? `font-medium text-white text-s ${isLandscape ? '' : 'mb-2 mt-3 block'}`
    : `font-medium text-gray-900 text-s ${isLandscape ? '' : 'mb-2 mt-3 block'}`;

  const formClass = isLandscape
    ? `grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 ${dark ? '' : 'rounded-lg bg-gray-50 px-4 py-2'}`
    : `flex flex-col flex-1 ${dark ? '' : 'rounded-lg bg-gray-50 px-4 py-2'}`;

  const colSpan2 = isLandscape ? 'col-start-2' : '';

  return (
    <form action={formAction} className={formClass}>
      <label className={labelClass} htmlFor='username'>Username</label>
      <IconInput id='username' name='username' type='text' placeholder='Choose a username' required minLength={2} maxLength={20} autoFocus variant={dark ? 'dark' : 'light'} icon={<UserIcon />} />

      <label className={labelClass} htmlFor='email'>Email</label>
      <IconInput id='email' name='email' type='email' placeholder='Enter your email address' required defaultValue={inviteEmail} disabled={!!inviteEmail} variant={dark ? 'dark' : 'light'} icon={<AtSymbolIcon />} />

      <label className={labelClass} htmlFor='password'>Password</label>
      <IconInput id='password' name='password' type='password' placeholder='Enter password' required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} variant={dark ? 'dark' : 'light'} icon={<KeyIcon />} />

      <label className={labelClass} htmlFor='confirmPassword'>Confirm Password</label>
      <IconInput id='confirmPassword' name='confirmPassword' type='password' placeholder='Confirm password' required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} variant={dark ? 'dark' : 'light'} icon={<KeyIcon />} />

      <input type='hidden' name='redirectTo' value={callbackUrl} />
      {inviteToken && <input type='hidden' name='inviteToken' value={inviteToken} />}
      {inviteEmail && <input type='hidden' name='email' value={inviteEmail} />}

      <div className={`flex flex-col gap-2 mt-4 ${colSpan2}`}>
        <Button
          type='submit'
          className={dark ? 'w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200' : 'w-full'}
          aria-disabled={isPending || !!passwordError}
        >
          Sign up
        </Button>

        {onCancel && (
          <button
            type='button'
            onClick={onCancel}
            className='w-full text-sm text-white/40 hover:text-white/70 transition-colors cursor-pointer'
          >
            Cancel
          </button>
        )}

        {passwordError && (
          <div className='flex items-start gap-1 mt-1'>
            <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
            <p className='text-xs text-red-400'>{passwordError}</p>
          </div>
        )}

        {errorMessage && (
          <div className='flex items-start gap-1 mt-1'>
            <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
            <p className='text-xs text-red-400'>{errorMessage}</p>
          </div>
        )}

        {onToggleMode && (
          <div className={`mt-4 text-center text-sm ${dark ? 'text-white/60' : 'text-gray-600'}`}>
            Already have an account?{' '}
            <button
              type='button'
              onClick={onToggleMode}
              className={dark ? 'text-blue-300 hover:text-blue-200 font-medium underline' : 'text-blue-600 hover:text-blue-500 font-medium underline'}
            >
              Sign in
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
