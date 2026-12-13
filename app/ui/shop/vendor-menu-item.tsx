'use client';

import { useState } from 'react';
import { Button } from '@iam/ui';
import ProductModal from './product-modal';
import type { ApiProduct } from '@iam/shared-types';
interface VendorMenuItemProps {
  product: ApiProduct;
}

export default function VendorMenuItem({ product }: VendorMenuItemProps) {
  const [showModal, setShowModal] = useState(false);

  const imageUrl = product.image?.variants.find(v => v.size === 'sm')?.url
    ?? product.image?.variants[0]?.url
    ?? null;

  return (
    <>
      <div className='flex gap-3 py-3 px-4 border-b border-gray-800'>
        {imageUrl && (
          <img
            src={imageUrl}
            alt={product.title}
            className='w-20 h-20 object-cover rounded-lg shrink-0'
          />
        )}
        <div className='flex flex-col flex-1 min-w-0 justify-between py-0.5'>
          <div>
            <div className='flex justify-between gap-2'>
              <span className='text-white font-medium text-sm truncate'>{product.title}</span>
              <span className='text-blue-400 text-sm font-semibold whitespace-nowrap'>
                ${product.price.toFixed(2)}
              </span>
            </div>
            {product.blurb && (
              <p className='text-gray-400 text-xs mt-0.5 line-clamp-2'>{product.blurb}</p>
            )}
          </div>
          <div className='flex justify-end mt-2'>
            <Button size='sm' variant='secondary' onClick={() => setShowModal(true)}>
              Add to order
            </Button>
          </div>
        </div>
      </div>

      {showModal && <ProductModal product={product} onClose={() => setShowModal(false)} />}
    </>
  );
}
