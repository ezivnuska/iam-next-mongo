import { clsx } from 'clsx';

interface PageSectionHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export default function PageSectionHeader({ title, subtitle, actions }: PageSectionHeaderProps) {
  return (
    <div className={clsx('px-4 py-3 border-b border-gray-800', actions && 'flex items-center justify-between gap-3')}>
      <div>
        <h1 className='text-white text-lg font-semibold'>{title}</h1>
        {subtitle && <p className='text-gray-400 text-sm'>{subtitle}</p>}
      </div>
      {actions && <div className='shrink-0'>{actions}</div>}
    </div>
  );
}
