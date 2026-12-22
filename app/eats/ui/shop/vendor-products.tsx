'use client';

import { useState, useEffect } from 'react';
import ProductListItem from './product-list-item';
import ProductForm from './product-form';
import type { ApiProduct } from '@iam/shared-types';

interface VendorProductsProps {
  initialProducts: ApiProduct[];
  triggerAdd?: number;
}

export default function VendorProducts({ initialProducts, triggerAdd }: VendorProductsProps) {
  const [products, setProducts] = useState(initialProducts);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (triggerAdd) setShowForm(true);
  }, [triggerAdd]);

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
      {showForm && (
        <div className='px-2 py-4'>
          <ProductForm
            onSaved={handleSaved}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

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
