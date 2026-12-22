import clsx from 'clsx';

interface ChromeSlotProps {
    children: React.ReactNode;
    vertical?: boolean;
    fill?: boolean;
    align?: 'center' | 'start' | 'end';
    className?: string;
}

export default function ChromeSlot({ children, vertical = false, fill = false, align = 'center', className }: ChromeSlotProps) {
    return (
        <div className={clsx(
            '@container flex',
            align === 'start'
                ? (vertical ? 'items-start justify-center' : 'items-center justify-start')
                : align === 'end'
                    ? (vertical ? 'items-end justify-center' : 'items-center justify-end')
                    : 'items-center justify-center',
            fill
                ? clsx('flex-1', vertical ? 'w-full' : 'h-full')
                : clsx('aspect-square shrink-0', vertical ? 'w-full' : 'h-full'),
            className,
        )}>
            {children}
        </div>
    );
}
