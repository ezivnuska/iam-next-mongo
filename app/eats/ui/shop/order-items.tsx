import type { ApiOrderItem } from '@iam/shared-types';
import { getOrderTotal } from '@iam/shared-types';

interface OrderItemsProps {
  items: ApiOrderItem[];
}

export default function OrderItems({ items }: OrderItemsProps) {
  const total = getOrderTotal(items.map(({ product, quantity }) => ({ product: { price: product.price }, quantity })));

  return (
    <div className='flex flex-col gap-0.5'>
      {items.map(({ product, quantity }, i) => (
        <div key={i} className='flex items-baseline justify-between gap-2 text-sm px-1'>
          <span className='text-gray-400 w-6 shrink-0'>{quantity}×</span>
          <span className='text-gray-200 flex-1 truncate'>{product.title}</span>
          <span className='text-gray-400 shrink-0'>${(product.price * quantity).toFixed(2)}</span>
        </div>
      ))}
      <div className='flex justify-between text-sm font-semibold pt-2 mt-1 border-t border-gray-700 px-1'>
        <span className='text-gray-300'>Total</span>
        <span className='text-white'>${total.toFixed(2)}</span>
      </div>
    </div>
  );
}
