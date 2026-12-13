'use client';

import { useState } from 'react';
import { Button } from '@iam/ui';
import ProductListItem from './product-list-item';
import ProductForm from './product-form';
import type { ApiProduct } from '@iam/shared-types';

interface VendorProductsProps {
  initialProducts: ApiProduct[];
}

export default function VendorProducts({ initialProducts }: VendorProductsProps) {
  const [products, setProducts] = useState(initialProducts);
  const [showForm, setShowForm] = useState(false);

  const handleSaved = (product: ApiProduct) => {
    setProducts(prev => {
      const idx = prev.findIndex(p => p.id === product.id);
      return idx > -1
        ? prev.map(p => p.id === product.id ? product : p)
        : [product, ...prev];
    });
    setShowForm(false);
  };

  const handleDeleted = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className='flex flex-col'>
      {/* Toolbar */}
      <div className='flex items-center justify-between px-4 py-3 border-b border-gray-800'>
        <span className='text-gray-400 text-sm'>
          {products.length} product{products.length !== 1 ? 's' : ''}
        </span>
        {!showForm && (
          <Button size='sm' variant='active' onClick={() => setShowForm(true)}>
            + New Product
          </Button>
        )}
      </div>

      {/* New product form */}
      {showForm && (
        <div className='p-4'>
          <ProductForm
            onSaved={handleSaved}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {/* Product list */}
      {products.length === 0 && !showForm ? (
        <p className='text-gray-500 text-sm text-center py-12'>
          No products yet. Add your first one above.
        </p>
      ) : (
        <div className='flex flex-col'>
          {products.map(p => (
            <ProductListItem
              key={p.id}
              product={p}
              onUpdated={handleSaved}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      )}
    </div>
  );
}
