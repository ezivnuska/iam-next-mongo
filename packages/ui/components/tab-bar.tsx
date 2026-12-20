'use client';

import clsx from 'clsx';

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
        <div className='w-full h-12 flex bg-gray-900'>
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
                            'flex overflow-hidden transition-all duration-300 ease-in-out cursor-pointer',
                            isActive
                                ? 'grow shrink justify-between text-white bg-white'
                                : 'grow-0 shrink-0 justify-center text-gray-400 hover:text-white',
                        )}
                    >
                        <div className={clsx('flex items-center justify-between w-full px-2 py-1 pb-2 mb-1', isActive && 'bg-gray-700')}>
                            <div className='flex items-center'>
                                <div className='relative shrink-0'>
                                    <tab.icon className='w-6 h-6' />
                                    {!!tab.badge && tab.badge > 0 && (
                                        <span className='absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full text-[8px] font-bold flex items-center justify-center leading-none'>
                                            {tab.badge > 9 ? '9+' : tab.badge}
                                        </span>
                                    )}
                                </div>
                                <span className={clsx(
                                    'text-sm font-semibold whitespace-nowrap transition-all duration-300 overflow-hidden',
                                    isActive ? 'opacity-100 max-w-32 ml-2' : 'opacity-0 max-w-0',
                                )}>
                                    {tab.label}
                                </span>
                            </div>
                            {isActive && tab.action && (
                                <div className='animate-appear shrink-0'>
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
