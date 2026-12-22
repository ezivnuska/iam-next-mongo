'use client';

import { forwardRef } from 'react';
import clsx from 'clsx';

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    ring?: 'sky' | 'red';
    shape?: 'rounded' | 'pill';
}

const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
    ({ ring = 'sky', shape = 'rounded', className, ...props }, ref) => (
        <textarea
            ref={ref}
            className={clsx(
                'border border-gray-600 bg-gray-800 text-white px-3 py-2 resize-none',
                'focus:outline-none focus:ring-2 focus:border-transparent',
                'disabled:bg-gray-700 disabled:cursor-not-allowed placeholder:text-gray-500',
                shape === 'rounded' ? 'rounded-lg' : 'rounded-2xl',
                ring === 'sky' ? 'focus:ring-sky-500' : 'focus:ring-red-500',
                className,
            )}
            {...props}
        />
    )
);

FormTextarea.displayName = 'FormTextarea';
export default FormTextarea;
