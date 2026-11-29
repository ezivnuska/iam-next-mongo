// app/ui/signup-form.tsx

'use client';

import { ubuntu } from '@iam/ui';
import { AtSymbolIcon, KeyIcon, ExclamationCircleIcon, UserIcon } from '@heroicons/react/24/outline';
import { Button } from '@iam/ui';
import { useActionState, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { register, type RegisterResult } from '@/app/lib/actions/register';

interface SignupFormProps {
  onToggleMode?: () => void;
  onCancel?: () => void;
  callbackUrl?: string;
  dark?: boolean;
  isLandscape?: boolean;
  isExpanded?: boolean;
  onExpand?: () => void;
}

export default function SignupForm({ onToggleMode, onCancel, callbackUrl: propCallbackUrl, dark = false, isLandscape = false, isExpanded = false, onExpand }: SignupFormProps = {}) {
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
    ? 'mb-2 mt-3 block text-s font-medium text-white'
    : 'mb-2 mt-3 block text-s font-medium text-gray-900';

  const inputClass = dark
    ? 'peer block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/40'
    : 'peer block w-full rounded-md border border-gray-200 bg-white text-gray-900 py-[9px] pl-10 text-sm outline-2 placeholder:text-gray-500';

  const inputDisabledClass = dark
    ? 'peer block w-full rounded-md border border-white/20 bg-white/5 text-white/40 py-[9px] pl-10 text-sm outline-2 placeholder:text-white/20 cursor-not-allowed'
    : 'peer block w-full rounded-md border border-gray-200 bg-white text-gray-900 py-[9px] pl-10 text-sm outline-2 placeholder:text-gray-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed';

  const iconClass = dark
    ? 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 peer-focus:text-white'
    : 'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 peer-focus:text-gray-900';

  const fields = (
    <>
      <label className={labelClass} htmlFor='username'>Username</label>
      <div className='relative'>
        <input
          id='username'
          name='username'
          type='text'
          placeholder='Choose a username'
          required
          minLength={2}
          maxLength={20}
          autoFocus
          className={inputClass}
        />
        <UserIcon className={iconClass} />
      </div>

      <label className={labelClass} htmlFor='email'>Email</label>
      <div className='relative'>
        <input
          id='email'
          name='email'
          type='email'
          placeholder='Enter your email address'
          required
          defaultValue={inviteEmail}
          disabled={!!inviteEmail}
          className={!!inviteEmail ? inputDisabledClass : inputClass}
        />
        <AtSymbolIcon className={iconClass} />
      </div>

      <label className={labelClass} htmlFor='password'>Password</label>
      <div className='relative'>
        <input
          id='password'
          name='password'
          type='password'
          placeholder='Enter password'
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        <KeyIcon className={iconClass} />
      </div>

      <label className={labelClass} htmlFor='confirmPassword'>Confirm Password</label>
      <div className='relative'>
        <input
          id='confirmPassword'
          name='confirmPassword'
          type='password'
          placeholder='Confirm password'
          required
          minLength={6}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={inputClass}
        />
        <KeyIcon className={iconClass} />
      </div>

      {passwordError && (
        <div className='flex h-8 items-end space-x-1 mt-1'>
          <ExclamationCircleIcon className='h-5 w-5 text-red-500' />
          <p className='text-sm text-red-500'>{passwordError}</p>
        </div>
      )}

      <input type='hidden' name='redirectTo' value={callbackUrl} />
      {inviteToken && <input type='hidden' name='inviteToken' value={inviteToken} />}
      {inviteEmail && <input type='hidden' name='email' value={inviteEmail} />}
    </>
  );

  const actions = (
    <>
      <Button
        type={isExpanded ? 'submit' : 'button'}
        onClick={!isExpanded ? onExpand : undefined}
        className={dark ? 'w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200' : 'w-full'}
        aria-disabled={isPending || !!passwordError}
      >
        Sign up
      </Button>

      {isExpanded && onCancel && (
        <button
          type='button'
          onClick={onCancel}
          className='mt-3 w-full text-sm text-white/40 hover:text-white/70 transition-colors cursor-pointer'
        >
          Cancel
        </button>
      )}

      {isExpanded && errorMessage && (
        <div className='flex h-8 items-end space-x-1 mt-2'>
          <ExclamationCircleIcon className='h-5 w-5 text-red-500' />
          <p className='text-sm text-red-500'>{errorMessage}</p>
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
    </>
  );

  return (
    <form action={formAction} className='flex flex-col flex-1'>
      <div className={`flex flex-1 ${isLandscape ? 'flex-row items-center' : 'flex-col'} ${dark ? '' : 'rounded-lg bg-gray-50 px-4 py-2'}`}>
        <div
          className={isExpanded ? 'px-4' : undefined}
          style={{
            flex: isExpanded ? 1 : 0,
            width: isExpanded ? undefined : 0,
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            transition: 'flex 400ms ease-in-out 500ms',
          }}
        >
          {fields}
        </div>
        <div className={isLandscape ? 'flex flex-col' : 'px-4'} style={isLandscape ? { marginLeft: 'auto' } : undefined}>
          {actions}
        </div>
      </div>
    </form>
  );
}
