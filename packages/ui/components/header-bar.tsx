import clsx from 'clsx';

interface HeaderBarProps {
    children: React.ReactNode;
    className?: string;
}

export default function HeaderBar({ children, className }: HeaderBarProps) {
    return (
        <div className={clsx('h-14 flex items-center w-full', className)}>
            {children}
        </div>
    );
}
