'use client';

import { useState, useTransition } from 'react';
import { Button } from '@iam/ui';
import ProductForm from './product-form';
import { deleteProduct } from '@/app/lib/actions/shop-products';
import type { ApiProduct } from '@iam/shared-types';

interface ProductListItemProps {
  product: ApiProduct;
  onUpdated: (product: ApiProduct) => void;
  onDeleted: (id: string) => void;
}

export default function ProductListItem({ product, onUpdated, onDeleted }: ProductListItemProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();

  const imageUrl = product.image?.variants.find(v => v.size === 'small')?.url
    ?? product.image?.variants[0]?.url;

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteProduct(product.id);
      if ('ok' in result) onDeleted(product.id);
    });
  };

  if (editing) {
    return (
      <ProductForm
        product={product}
        onSaved={(updated) => { onUpdated(updated); setEditing(false); }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className='flex gap-3 py-3 px-4 border-b border-gray-800'>
      {imageUrl ? (
        <img src={imageUrl} alt={product.title} className='w-14 h-14 rounded-lg object-cover shrink-0' />
      ) : (
        <div className='w-14 h-14 rounded-lg bg-gray-800 shrink-0' />
      )}

      <div className='flex flex-col flex-1 min-w-0 justify-between py-0.5'>
        <div className='flex justify-between gap-2'>
          <span className='text-white font-medium text-sm truncate'>{product.title}</span>
          <span className='text-blue-400 text-sm font-semibold whitespace-nowrap'>
            ${product.price.toFixed(2)}
          </span>
        </div>
        {product.blurb && (
          <p className='text-gray-500 text-xs line-clamp-1'>{product.blurb}</p>
        )}
        {product.category && (
          <span className='text-gray-600 text-xs'>{product.category}</span>
        )}
      </div>

      <div className='flex flex-col gap-1 justify-center shrink-0'>
        <Button size='xs' variant='secondary' onClick={() => setEditing(true)}>
          Edit
        </Button>
        {confirmDelete ? (
          <Button size='xs' variant='warn' disabled={isPending} onClick={handleDelete}>
            {isPending ? '…' : 'Confirm'}
          </Button>
        ) : (
          <Button size='xs' variant='ghost' onClick={() => setConfirmDelete(true)}
            className='text-red-500 hover:text-red-400'>
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}
