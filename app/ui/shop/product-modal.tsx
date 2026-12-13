'use client';

import { useState } from 'react';
import Modal from '@iam/ui/components/modal';
import { Button } from '@iam/ui';
import QuantityControl from './quantity-control';
import { useCart } from './cart-context';
import type { ApiProduct } from '@iam/shared-types';
interface ProductModalProps {
  product: ApiProduct;
  onClose: () => void;
}

export default function ProductModal({ product, onClose }: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const { addToCart, vendor } = useCart();

  const isFromDifferentVendor = vendor !== null && vendor.id !== product.vendor.id;

  const handleAdd = () => {
    addToCart(product, quantity);
    onClose();
  };

  const imageUrl = product.image?.variants.find(v => v.size === 'md')?.url
    ?? product.image?.variants.find(v => v.size === 'sm')?.url
    ?? product.image?.variants[0]?.url
    ?? null;

  return (
    <Modal onClose={onClose} contentClassName='relative w-full max-w-sm rounded-xl bg-gray-900 overflow-hidden shadow-2xl'>
      {imageUrl && (
        <img src={imageUrl} alt={product.title} className='w-full h-48 object-cover' />
      )}
      <div className='p-4 flex flex-col gap-3'>
        <div className='flex justify-between items-start gap-2'>
          <h2 className='text-white font-semibold text-lg leading-tight'>{product.title}</h2>
          <span className='text-blue-400 font-semibold whitespace-nowrap'>${product.price.toFixed(2)}</span>
        </div>

        {product.blurb && <p className='text-gray-300 text-sm'>{product.blurb}</p>}
        {product.desc && <p className='text-gray-400 text-sm'>{product.desc}</p>}

        {isFromDifferentVendor && (
          <p className='text-amber-400 text-xs bg-amber-950/40 rounded px-2 py-1'>
            Your cart contains items from {vendor!.username}. Adding this will clear your cart.
          </p>
        )}

        <div className='flex gap-2 items-center pt-1'>
          <QuantityControl value={quantity} onChange={setQuantity} />
          <Button
            variant='active'
            className='flex-1'
            onClick={() => {
              if (isFromDifferentVendor) {
                // clear cart then add — handled by reducer (new vendor replaces old)
              }
              handleAdd();
            }}
          >
            Add &mdash; ${(product.price * quantity).toFixed(2)}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
