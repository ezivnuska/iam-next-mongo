'use client';

import { useState } from 'react';
import { IconMenu } from '@iam/ui';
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
    const [activeId, setActiveId] = useState<string | undefined>(undefined);

    return (
        <div className='min-h-screen bg-gray-900 flex flex-col items-center justify-center gap-8 p-8'>
            <h1 className='text-white text-2xl font-semibold'>IconMenu Demo</h1>
            <IconMenu
                items={items.map(item => ({ ...item, onClick: setActiveId }))}
                activeId={activeId}
            />
            <p className='text-gray-400 text-sm'>
                {activeId ? `Active: ${activeId}` : 'Click a button to activate it'}
            </p>
        </div>
    );
}
