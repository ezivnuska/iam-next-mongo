interface EmptyStateProps {
  message: string;
}

export default function EmptyState({ message }: EmptyStateProps) {
  return <p className='text-gray-500 text-sm text-center py-12'>{message}</p>;
}
