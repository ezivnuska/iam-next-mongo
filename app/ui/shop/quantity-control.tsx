'use client';

interface QuantityControlProps {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}

export default function QuantityControl({ value, onChange, min = 1, max }: QuantityControlProps) {
  return (
    <div className='flex items-center border border-gray-600 rounded-lg overflow-hidden h-9'>
      <button
        type='button'
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        className='flex-1 h-full px-3 text-lg text-gray-300 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-r border-gray-600'
      >
        −
      </button>
      <span className='w-10 text-center text-sm font-semibold text-white'>{value}</span>
      <button
        type='button'
        onClick={() => onChange(value + 1)}
        disabled={max !== undefined && value >= max}
        className='flex-1 h-full px-3 text-lg text-gray-300 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-l border-gray-600'
      >
        +
      </button>
    </div>
  );
}
