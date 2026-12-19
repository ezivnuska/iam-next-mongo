'use client';

import { useState, useTransition } from 'react';
import { setDriverAvailability } from '@/app/eats/lib/actions/driver-availability';

interface DriverAvailabilityToggleProps {
  initialAvailable: boolean;
}

export default function DriverAvailabilityToggle({ initialAvailable }: DriverAvailabilityToggleProps) {
  const [available, setAvailable] = useState(initialAvailable);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    const next = !available;
    startTransition(async () => {
      const result = await setDriverAvailability(next);
      if ('available' in result) setAvailable(result.available);
    });
  };

  return (
    <button
      type='button'
      onClick={toggle}
      disabled={isPending}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors disabled:opacity-50 ${
        available
          ? 'bg-green-900/50 text-green-400 border border-green-700 hover:bg-green-900'
          : 'bg-gray-800 text-gray-400 border border-gray-700 hover:bg-gray-700'
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${available ? 'bg-green-400' : 'bg-gray-600'}`} />
      {isPending ? 'Updating…' : available ? 'Available' : 'Unavailable'}
    </button>
  );
}
