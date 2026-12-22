'use client';

import { forwardRef } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    ring?: 'sky' | 'red';
    shape?: 'rounded' | 'pill';
    variant?: 'dark' | 'transparent';
}

const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
    ({ ring = 'sky', shape = 'rounded', variant = 'dark', className, ...props }, ref) => (
        <textarea
            ref={ref}
            className={twMerge(clsx(
                'border px-3 py-2 text-sm text-white resize-none',
                'focus:outline-none focus:ring-2 focus:border-transparent',
                'disabled:cursor-not-allowed',
                shape === 'rounded' ? 'rounded-lg' : 'rounded-2xl',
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

FormTextarea.displayName = 'FormTextarea';
export default FormTextarea;
