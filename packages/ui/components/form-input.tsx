'use client';

import { forwardRef } from 'react';
import clsx from 'clsx';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    ring?: 'sky' | 'red';
}

const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
    ({ ring = 'sky', className, ...props }, ref) => (
        <input
            ref={ref}
            className={clsx(
                'border border-gray-600 bg-gray-800 text-white rounded-lg px-3 py-2 text-sm',
                'focus:outline-none focus:ring-2 focus:border-transparent',
                'disabled:bg-gray-700 disabled:cursor-not-allowed placeholder:text-gray-500',
                ring === 'sky' ? 'focus:ring-sky-500' : 'focus:ring-red-500',
                className,
            )}
            {...props}
        />
    )
);

FormInput.displayName = 'FormInput';
export default FormInput;
