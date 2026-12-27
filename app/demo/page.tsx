'use client';

import { useState } from 'react';
import { IconMenu, PillMenu } from '@iam/ui';
import {
    ChevronDoubleUpIcon,
    CheckIcon,
    ChevronUpIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';

const items = [
    { id: 'all_in', icon: ChevronDoubleUpIcon, label: 'All In' },
    { id: 'check', icon: CheckIcon, label: 'Check' },
    { id: 'bet', icon: ChevronUpIcon, label: 'Bet' },
    { id: 'fold', icon: XMarkIcon, label: 'Fold' },
];

export default function DemoPage() {
    const [iconActive, setIconActive] = useState<string | undefined>(undefined);
    const [pillActive, setPillActive] = useState<string | undefined>(undefined);

    return (
        <div className='min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-12 p-8'>
            <div className='flex flex-col items-center gap-4'>
                <p className='text-gray-500 text-xs uppercase tracking-widest'>IconMenu</p>
                <IconMenu
                    items={items.map(item => ({ ...item, onClick: setIconActive }))}
                    activeId={iconActive}
                />
                <p className='text-gray-400 text-sm'>
                    {iconActive ? `Active: ${iconActive}` : 'Click a button'}
                </p>
            </div>
            <div className='flex flex-col items-center gap-4'>
                <p className='text-gray-500 text-xs uppercase tracking-widest'>PillMenu</p>
                <PillMenu
                    items={items.map(item => ({ ...item, onClick: setPillActive }))}
                    activeId={pillActive}
                />
                <p className='text-gray-400 text-sm'>
                    {pillActive ? `Active: ${pillActive}` : 'Click a button'}
                </p>
            </div>
        </div>
    );
}
