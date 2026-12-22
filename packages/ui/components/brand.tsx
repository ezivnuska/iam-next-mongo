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
                <span className='font-bold text-white flex flex-col items-center leading-tight text-[11px] @[48px]:text-xs @[64px]:text-sm'>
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
                className={compact
                    ? 'font-bold leading-none text-white whitespace-nowrap text-sm @[80px]:text-base @[120px]:text-lg @[140px]:text-xl'
                    : 'font-bold leading-none text-white whitespace-nowrap'
                }
                style={compact ? undefined : { fontSize: 'clamp(18px, 4vw, 32px)' }}
            >
                {short ? 'iam' : 'iameric'}
            </span>
        </Link>
    );
}
