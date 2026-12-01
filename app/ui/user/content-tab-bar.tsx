'use client';

import clsx from 'clsx';

interface TabItem {
    value: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action?: React.ReactNode;
    badge?: number;
}

interface ContentTabBarProps {
    tabs: TabItem[];
    activeTab: string;
    onTabChange: (tab: string) => void;
}

export default function ContentTabBar({ tabs, activeTab, onTabChange }: ContentTabBarProps) {
    return (
        <div className='flex w-full h-14 bg-gray-900 border-b border-gray-700 text-white'>
            {tabs.map(tab => {
                const isActive = tab.value === activeTab;
                return (
                    <button
                        key={tab.value}
                        onClick={() => !isActive && onTabChange(tab.value)}
                        className={clsx(
                            'flex items-center overflow-hidden transition-all duration-300 ease-in-out cursor-pointer',
                            isActive
                                ? 'flex-1 px-4 justify-between text-white bg-gray-700'
                                : 'flex-none w-12 justify-center text-gray-400 hover:text-white',
                        )}
                    >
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
                    </button>
                );
            })}
        </div>
    );
}
