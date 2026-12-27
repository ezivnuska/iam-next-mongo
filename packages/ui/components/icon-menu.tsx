import clsx from 'clsx';

export interface IconMenuItem {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label?: string;
    onClick?: (id: string) => void;
}

interface IconMenuProps {
    items: IconMenuItem[];
    activeId?: string;
    className?: string;
}

export default function IconMenu({ items, activeId, className }: IconMenuProps) {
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
                            'rounded-full flex items-center justify-center transition-all duration-300',
                            active
                                ? 'w-16 h-16 bg-blue-500 text-white'
                                : 'w-10 h-10 bg-gray-800 text-blue-400 hover:bg-gray-700',
                        )}
                    >
                        <Icon className={clsx('transition-all duration-300', active ? 'size-8' : 'size-5')} />
                    </button>
                );
            })}
        </div>
    );
}
