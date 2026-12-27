import clsx from 'clsx';

export interface PillMenuItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    onClick?: (id: string) => void;
}

interface PillMenuProps {
    items: PillMenuItem[];
    activeId?: string;
    className?: string;
}

export default function PillMenu({ items, activeId, className }: PillMenuProps) {
    return (
        <div className={clsx('flex items-center gap-2', className)}>
            {items.map(({ id, icon: Icon, label, onClick }) => {
                const active = id === activeId;
                return (
                    <button
                        key={id}
                        aria-label={label}
                        onClick={() => onClick?.(id)}
                        className={clsx(
                            'h-10 rounded-full flex items-center transition-all duration-300',
                            active
                                ? 'bg-blue-500 text-white pl-2.5 pr-4'
                                : 'w-10 justify-center bg-gray-800 text-blue-400 hover:bg-gray-700',
                        )}
                    >
                        <Icon className='size-5 shrink-0' />
                        <span
                            className={clsx(
                                'overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300',
                                active ? 'max-w-xs ml-2 opacity-100' : 'max-w-0 opacity-0',
                            )}
                        >
                            {label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
