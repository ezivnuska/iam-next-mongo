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
        <div className='w-full h-10 flex bg-gray-900 pt-1 @container'>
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
                            'relative flex grow shrink items-center overflow-hidden transition-all duration-300 ease-in-out cursor-pointer py-1',
                            isActive
                                ? 'max-w-48 px-2 justify-between text-white bg-gray-700 rounded-lg'
                                : 'max-w-12 @[480px]:max-w-36 @[480px]:px-3 justify-center text-gray-400 hover:text-white',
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
                                isActive ? 'opacity-100 max-w-32 ml-2' : 'opacity-0 max-w-0 @[480px]:opacity-100 @[480px]:max-w-32 @[480px]:ml-2',
                            )}>
                                {tab.label}
                            </span>
                        </div>
                        {isActive && tab.action && (
                            <div className='animate-appear shrink-0'>
                                {tab.action}
                            </div>
                        )}
                        {isActive && (
                            <span className='absolute bottom-0 left-0 right-0 h-0.5 bg-green-400 rounded-full' />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
