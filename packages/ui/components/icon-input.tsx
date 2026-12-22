'use client';

import { forwardRef } from 'react';
import clsx from 'clsx';

interface IconInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    icon: React.ReactNode;
    variant?: 'dark' | 'light';
}

const IconInput = forwardRef<HTMLInputElement, IconInputProps>(
    ({ icon, variant = 'dark', className, ...props }, ref) => (
        <div className='relative'>
            <input
                ref={ref}
                className={clsx(
                    'peer block w-full rounded-md border py-[9px] pl-10 text-sm outline-2',
                    variant === 'dark'
                        ? 'border-white/40 bg-transparent text-white placeholder:text-white/40 disabled:border-white/20 disabled:bg-white/5 disabled:text-white/40 disabled:placeholder:text-white/20'
                        : 'border-gray-200 bg-white text-gray-900 placeholder:text-gray-500 disabled:bg-gray-100 disabled:text-gray-500',
                    'disabled:cursor-not-allowed',
                    className,
                )}
                {...props}
            />
            <div className={clsx(
                'pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 [&>svg]:w-full [&>svg]:h-full',
                variant === 'dark' ? 'text-white/40 peer-focus:text-white' : 'text-gray-500 peer-focus:text-gray-900',
            )}>
                {icon}
            </div>
        </div>
    )
);

IconInput.displayName = 'IconInput';
export default IconInput;
