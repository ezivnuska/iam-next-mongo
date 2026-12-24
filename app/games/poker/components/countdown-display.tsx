'use client';

interface CountdownDisplayProps {
  message: string | null;
}

export default function CountdownDisplay({ message }: CountdownDisplayProps) {
  if (!message) return null;

  return (
    <span className='nm-center-text text-white text-sm font-medium text-center'>
      {message}
    </span>
  );
}
