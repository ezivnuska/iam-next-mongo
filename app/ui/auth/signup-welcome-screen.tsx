'use client';

import { useActionState, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Screen, Button, IconInput, AtSymbolIcon, KeyIcon, ExclamationCircleIcon, UserIcon } from '@iam/ui';
import { register, type RegisterResult } from '@/app/lib/actions/register';
import VerificationCodeForm from '@/app/ui/auth/verification-code-form';

interface SignupWelcomeScreenProps {
    inviteError?: string;
}

export default function SignupWelcomeScreen({ inviteError }: SignupWelcomeScreenProps) {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';
    const inviteToken = searchParams.get('invite') || '';
    const inviteEmail = searchParams.get('email') || '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState<string | undefined>();

    const [state, formAction, isPending] = useActionState<RegisterResult, FormData>(
        async (_prev, formData) => {
            if (password !== confirmPassword) return { error: 'Passwords do not match' };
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

    if (inviteError) {
        return (
            <div className='flex flex-1 flex-col items-center justify-center bg-black px-6'>
                <p className='text-sm text-red-400'>{inviteError}</p>
                <Link href='/signin' className='mt-3 inline-block text-sm text-white/50 hover:text-white/80 transition-colors'>
                    Return to sign in
                </Link>
            </div>
        );
    }

    const errorMessage = state && 'error' in state ? state.error : undefined;

    const labelClass = 'mb-2 mt-3 block text-s font-medium text-white';

    if (state && 'success' in state) {
        return (
            <Screen>
                <VerificationCodeForm email={state.email} />
            </Screen>
        );
    }

    return (
        <Screen>
            <div className='flex flex-col flex-1 bg-black px-4 py-6'>
                <form action={formAction} className='flex flex-col gap-1'>
                    <label className={labelClass} htmlFor='username'>Username</label>
                    <IconInput id='username' name='username' type='text' placeholder='Choose a username' required minLength={2} maxLength={20} autoFocus icon={<UserIcon />} />

                    <label className={labelClass} htmlFor='email'>Email</label>
                    <IconInput id='email' name='email' type='email' placeholder='Enter your email address' required defaultValue={inviteEmail} disabled={!!inviteEmail} icon={<AtSymbolIcon />} />

                    <label className={labelClass} htmlFor='password'>Password</label>
                    <IconInput id='password' name='password' type='password' placeholder='Enter password' required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} icon={<KeyIcon />} />

                    <label className={labelClass} htmlFor='confirmPassword'>Confirm Password</label>
                    <IconInput id='confirmPassword' name='confirmPassword' type='password' placeholder='Confirm password' required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} icon={<KeyIcon />} />

                    <input type='hidden' name='redirectTo' value={callbackUrl} />
                    {inviteToken && <input type='hidden' name='inviteToken' value={inviteToken} />}
                    {inviteEmail && <input type='hidden' name='email' value={inviteEmail} />}

                    <div className='flex flex-col gap-3 mt-4'>
                        <Button
                            type='submit'
                            aria-disabled={isPending || !!passwordError}
                            className='w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200'
                        >
                            Sign up
                        </Button>
                        {passwordError && (
                            <div className='flex items-start gap-1'>
                                <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                <p className='text-xs text-red-400'>{passwordError}</p>
                            </div>
                        )}
                        {errorMessage && (
                            <div className='flex items-start gap-1'>
                                <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
                                <p className='text-xs text-red-400'>{errorMessage}</p>
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </Screen>
    );
}
