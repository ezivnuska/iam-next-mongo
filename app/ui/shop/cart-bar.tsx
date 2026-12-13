'use client';

import { useState } from 'react';
import { useCart } from './cart-context';
import { useRouter } from 'next/navigation';

export default function CartBar() {
  const { items, vendor, total, itemCount, removeOne, removeAll, clearCart } = useCart();
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();

  if (itemCount === 0) return null;

  return (
    <div className='fixed bottom-0 left-0 right-0 z-40 bg-gray-900 border-t border-gray-700 shadow-2xl'>
      {/* Summary row — always visible */}
      <button
        type='button'
        onClick={() => setExpanded(v => !v)}
        className='w-full flex items-center justify-between px-4 py-3 text-left'
      >
        <span className='font-semibold text-white'>
          {vendor?.username} &mdash; ${total.toFixed(2)}
        </span>
        <span className='text-gray-400 text-sm'>
          {itemCount} item{itemCount !== 1 ? 's' : ''} {expanded ? '▲' : '▼'}
        </span>
      </button>

      {expanded && (
        <div className='px-4 pb-4 flex flex-col gap-2'>
          {items.map(({ product, quantity }) => (
            <div key={product.id} className='flex items-center justify-between gap-3'>
              <span className='text-gray-300 text-sm flex-1 truncate'>
                {quantity}× {product.title}
              </span>
              <span className='text-gray-400 text-sm'>${(product.price * quantity).toFixed(2)}</span>
              <div className='flex gap-1'>
                <button
                  type='button'
                  onClick={() => removeOne(product.id)}
                  className='w-7 h-7 rounded bg-gray-800 text-gray-300 hover:bg-gray-700 text-sm'
                >
                  −
                </button>
                <button
                  type='button'
                  onClick={() => removeAll(product.id)}
                  className='w-7 h-7 rounded bg-gray-800 text-red-400 hover:bg-red-900 text-sm'
                >
                  ✕
                </button>
              </div>
            </div>
          ))}

          <div className='flex gap-2 pt-2'>
            <button
              type='button'
              onClick={() => { router.push('/checkout'); setExpanded(false); }}
              className='flex-1 h-10 rounded-lg bg-blue-500 text-white font-semibold hover:bg-blue-600 transition-colors'
            >
              Place Order
            </button>
            <button
              type='button'
              onClick={() => { clearCart(); setExpanded(false); }}
              className='h-10 px-4 rounded-lg bg-gray-800 text-gray-400 hover:bg-gray-700 transition-colors text-sm'
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
