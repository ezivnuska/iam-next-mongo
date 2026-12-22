'use client';

import clsx from 'clsx';
import Badge from './badge';

export interface TabItem {
    value: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action?: React.ReactNode;
    badge?: number;
}

interface TabBarProps {
    tabs: TabItem[];
    activeTab: string;
    onTabChange: (tab: string) => void;
}

export default function TabBar({ tabs, activeTab, onTabChange }: TabBarProps) {
    return (
        <div className='w-full h-[var(--chrome-height)] flex gap-1 px-2 py-1 @container'>
            {tabs.map((tab) => {
                const isActive = tab.value === activeTab;
                return (
                    <div
                        key={tab.value}
                        role='tab'
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => !isActive && onTabChange(tab.value)}
                        className={clsx(
                            'relative flex items-center basis-12 overflow-hidden transition-all duration-300 ease-in-out cursor-pointer py-3',
                            isActive
                                ? 'grow shrink px-2 justify-center text-white'
                                : 'grow-0 shrink-0 justify-center text-gray-400 hover:text-white',
                        )}
                    >
                        <div className='flex items-center gap-3'>
                            <div className='relative shrink-0'>
                                <tab.icon className='w-6 h-6' />
                                {!!tab.badge && <Badge count={tab.badge} overlay />}
                            </div>
                            <span className={clsx(
                                'text-sm font-semibold whitespace-nowrap transition-all duration-300 overflow-hidden',
                                isActive ? 'opacity-100 max-w-32' : 'opacity-0 max-w-0',
                            )}>
                                {tab.label}
                            </span>
                            {isActive && tab.action && (
                                <div className='animate-appear shrink-0 bg-transparent border border-white/30 rounded-lg p-1 hover:bg-gray-800 transition-colors'>
                                    {tab.action}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
