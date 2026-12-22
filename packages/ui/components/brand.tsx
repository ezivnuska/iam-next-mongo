'use client';

import Link from 'next/link';

interface BrandProps {
    href?: string;
    compact?: boolean;
    short?: boolean;
    stacked?: boolean;
}

export default function Brand({ href = '/', compact = false, short = false, stacked = false }: BrandProps) {
    if (stacked) {
        return (
            <Link href={href} className='no-underline' style={{ color: 'inherit' }}>
                <span className='font-bold text-white flex flex-col items-center leading-tight' style={{ fontSize: 'clamp(11px, 1.8vh, 16px)' }}>
                    <span>iam</span>
                    <span>eric</span>
                </span>
            </Link>
        );
    }
    return (
        <Link
            href={href}
            className='no-underline'
            style={{ color: 'inherit' }}
        >
            <span
                className='font-bold leading-none text-white whitespace-nowrap'
                style={{ fontSize: compact ? '20px' : 'clamp(18px, 4vw, 32px)' }}
            >
                {short ? 'iam' : 'iameric'}
            </span>
        </Link>
    );
}
