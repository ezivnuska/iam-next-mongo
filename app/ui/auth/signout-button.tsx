// app/ui/auth/signout-button.tsx

"use client";

import { useState } from "react";
import { useUser } from "@/app/lib/providers/user-provider";

export default function SignOutButton({ variant = 'icon' }: { variant?: 'icon' | 'labeled' }) {
    const { status, signOut } = useUser();
    const [confirming, setConfirming] = useState(false);
    const isSigningOut = status === 'signing-out';

    if (variant === 'labeled') {
        if (confirming) {
            return (
                <div className='flex items-center gap-2'>
                    <button
                        onClick={signOut}
                        disabled={isSigningOut}
                        className={`bg-transparent text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${isSigningOut ? 'text-orange-400' : 'text-yellow-400 hover:text-yellow-200'}`}
                    >
                        {isSigningOut ? 'Signing out…' : 'Sign out'}
                    </button>
                    {!isSigningOut && (
                        <button
                            onClick={() => setConfirming(false)}
                            className='bg-transparent text-sm font-medium text-sky-200 hover:text-white transition-colors cursor-pointer'
                        >
                            Cancel
                        </button>
                    )}
                </div>
            );
        }
        return (
            <button
                onClick={() => setConfirming(true)}
                disabled={isSigningOut}
                className='bg-transparent text-sm font-medium text-sky-200 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
            >
                Sign out
            </button>
        );
    }

    return (
        <button
            onClick={signOut}
            disabled={isSigningOut}
            aria-label='Sign out'
            className='flex items-center justify-center text-gray-400 hover:text-red-500 active:text-red-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
        >
            <svg xmlns='http://www.w3.org/2000/svg' className='w-7 h-7' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
                <path d='M18.364 5.636a9 9 0 1 1-12.728 0' />
                <line x1='12' y1='2' x2='12' y2='12' />
            </svg>
        </button>
    );
}
