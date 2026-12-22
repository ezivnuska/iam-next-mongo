import clsx from 'clsx';

interface ChromeSlotProps {
    children: React.ReactNode;
    vertical?: boolean;
    className?: string;
}

export default function ChromeSlot({ children, vertical = false, className }: ChromeSlotProps) {
    return (
        <div className={clsx(
            '@container aspect-square shrink-0 flex items-center justify-center',
            vertical ? 'w-full' : 'h-full',
            className,
        )}>
            {children}
        </div>
    );
}
