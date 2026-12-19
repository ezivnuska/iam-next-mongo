'use client';

import { useState } from 'react';
import { Button } from '@iam/ui';
import ProductForm from './product-form';
import { deleteProduct } from '@/app/eats/lib/actions/shop-products';
import type { ApiProduct } from '@iam/shared-types';
import { getImageUrl } from '@/app/lib/utils/images';

interface ProductListItemProps {
  product: ApiProduct;
  onUpdated: (product: ApiProduct) => void;
  onDeleted: (id: string) => void;
}

export default function ProductListItem({ product, onUpdated, onDeleted }: ProductListItemProps) {
  const [editing, setEditing]       = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading]       = useState(false);

  const imageUrl = getImageUrl(product.image, 'sm');

  const handleDelete = async () => {
    setLoading(true);
    const result = await deleteProduct(product.id);
    setLoading(false);
    if ('ok' in result) onDeleted(product.id);
  };

  if (editing) {
    return (
      <div className='p-4'>
        <ProductForm product={product} onSaved={(p) => { onUpdated(p); setEditing(false); }} onCancel={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div className='flex gap-3 px-4 py-3 border-b border-gray-800 items-start'>
      {imageUrl ? (
        <img src={imageUrl} alt={product.title} className='w-14 h-14 rounded-lg object-cover shrink-0' />
      ) : (
        <div className='w-14 h-14 rounded-lg bg-gray-800 shrink-0' />
      )}
      <div className='flex-1 min-w-0'>
        <div className='flex justify-between gap-2'>
          <span className='text-white font-medium text-sm truncate'>{product.title}</span>
          <span className='text-blue-400 text-sm font-semibold whitespace-nowrap'>${product.price.toFixed(2)}</span>
        </div>
        {product.category && <span className='text-gray-500 text-xs'>{product.category}</span>}
        {product.blurb && <p className='text-gray-400 text-xs mt-0.5 line-clamp-2'>{product.blurb}</p>}
      </div>
      <div className='flex gap-1 shrink-0'>
        <Button size='sm' variant='secondary' onClick={() => setEditing(true)}>Edit</Button>
        {confirming ? (
          <Button size='sm' variant='warn' disabled={loading} onClick={handleDelete}>Confirm</Button>
        ) : (
          <Button size='sm' variant='secondary' onClick={() => setConfirming(true)}>Delete</Button>
        )}
      </div>
    </div>
  );
}
