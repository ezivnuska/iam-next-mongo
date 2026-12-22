'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/app/eats/ui/shop/cart-context';
import { useUser } from '@/app/lib/providers/user-provider';
import OrderItems from '@/app/eats/ui/shop/order-items';
import { Button, FormInput, Alert } from '@iam/ui';
import FormOverlay from '@/app/ui/form-overlay';
import { submitOrder } from '@/app/eats/lib/actions/shop-orders';

export default function CartPage() {
  const { items, vendor, total, clearCart } = useCart();
  const { user } = useUser();
  const router = useRouter();

  const stored = (user as any)?.address;
  const [address1, setAddress1] = useState(stored?.address1 ?? '');
  const [city, setCity]         = useState(stored?.city ?? '');
  const [state, setState]       = useState(stored?.state ?? '');
  const [zip, setZip]           = useState(stored?.zip ?? '');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  if (items.length === 0) {
    router.replace('/eats/customer/vendors');
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || !user) return;
    setLoading(true);
    setError(null);
    const result = await submitOrder(items, vendor.id, { address1, city, state, zip });
    setLoading(false);
    if ('error' in result) {
      setError(result.error);
    } else {
      clearCart();
      router.push('/eats/customer/orders');
    }
  };

  return (
    <div className='flex flex-col max-w-md mx-auto px-4 py-6 gap-6'>
      <h1 className='text-white text-xl font-semibold'>Checkout</h1>

      <div className='rounded-xl bg-gray-900 border border-gray-800 p-4'>
        <p className='text-gray-400 text-xs uppercase tracking-wide mb-3'>
          Order from {vendor?.username}
        </p>
        <OrderItems items={items.map(({ product, quantity }) => ({ product, quantity }))} />
      </div>

      <FormOverlay loading={loading}>
      <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
        <h2 className='text-white font-medium'>Delivery address</h2>

        <FormInput className='w-full' placeholder='Street address' value={address1} onChange={e => setAddress1(e.target.value)} required />
        <div className='flex gap-2'>
          <FormInput className='flex-1' placeholder='City' value={city} onChange={e => setCity(e.target.value)} required />
          <FormInput className='w-16' placeholder='ST' value={state} onChange={e => setState(e.target.value)} maxLength={2} required />
          <FormInput className='w-24' placeholder='ZIP' value={zip} onChange={e => setZip(e.target.value)} required />
        </div>

        {error && <Alert>{error}</Alert>}

        <Button type='submit' variant='active' disabled={loading} className='w-full'>
          {loading ? 'Placing order…' : `Place order — $${total.toFixed(2)}`}
        </Button>
      </form>
      </FormOverlay>
    </div>
  );
}
