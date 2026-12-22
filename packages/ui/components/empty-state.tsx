import { twMerge } from 'tailwind-merge';

interface EmptyStateProps {
  message: string;
  className?: string;
}

export default function EmptyState({ message, className }: EmptyStateProps) {
  return <p className={twMerge('text-gray-500 text-sm text-center py-12', className)}>{message}</p>;
}
