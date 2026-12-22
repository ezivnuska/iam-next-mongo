'use client';

import { forwardRef } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    ring?: 'sky' | 'red';
    variant?: 'dark' | 'transparent';
}

const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
    ({ ring = 'sky', variant = 'dark', className, ...props }, ref) => (
        <input
            ref={ref}
            className={twMerge(clsx(
                'border rounded-lg px-3 py-2 text-sm text-white',
                'focus:outline-none focus:ring-2 focus:border-transparent',
                'disabled:cursor-not-allowed',
                variant === 'dark'
                    ? 'border-gray-600 bg-gray-800 disabled:bg-gray-700 placeholder:text-gray-500'
                    : 'border-white/40 bg-transparent placeholder:text-white/40 disabled:opacity-50',
                ring === 'sky' ? 'focus:ring-sky-500' : 'focus:ring-red-500',
                className,
            ))}
            {...props}
        />
    )
);

FormInput.displayName = 'FormInput';
export default FormInput;
