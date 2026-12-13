'use client';

import { useState } from 'react';
import { Button } from '@iam/ui';
import type { ApiOrder, OrderStatus } from '@iam/shared-types';

interface OrderProcessButtonProps {
  order: ApiOrder;
  role: 'customer' | 'vendor' | 'driver' | 'admin';
  onOrderUpdated: (order: ApiOrder) => void;
}

async function callOrderAction(endpoint: string, body: Record<string, unknown>): Promise<ApiOrder | null> {
  const res = await fetch(`/api/mobile/orders/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'include',
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.order ?? null;
}

export default function OrderProcessButton({ order, role, onOrderUpdated }: OrderProcessButtonProps) {
  const [loading, setLoading] = useState(false);

  const act = async (endpoint: string, extra: Record<string, unknown> = {}) => {
    setLoading(true);
    const updated = await callOrderAction(endpoint, { id: order.id, ...extra });
    setLoading(false);
    if (updated) onOrderUpdated(updated);
  };

  if (role === 'customer') {
    if (order.status === 0) return (
      <Button size='sm' variant='warn' disabled={loading} onClick={() => act('close', {})}>
        Cancel Order
      </Button>
    );
    if (order.status === 5) return (
      <Button size='sm' variant='active' disabled={loading} onClick={() => act('close')}>
        Confirm Receipt
      </Button>
    );
    return null;
  }

  if (role === 'vendor') {
    if (order.status === 0) return (
      <Button size='sm' variant='active' disabled={loading} onClick={() => act('confirm')}>
        Confirm Order
      </Button>
    );
    if (!order.ready && order.status < 4) return (
      <Button size='sm' variant='secondary' disabled={loading} onClick={() => act('ready')}>
        Mark Ready
      </Button>
    );
    return null;
  }

  if (role === 'driver') {
    if (order.status === 1) return (
      <Button size='sm' variant='active' disabled={loading} onClick={() => act('accept')}>
        Accept Delivery
      </Button>
    );
    if (order.status === 2) return (
      <Button size='sm' variant='secondary' disabled={loading} onClick={() => act('arrived')}>
        Arrived at Vendor
      </Button>
    );
    if (order.status === 3) return (
      <Button size='sm' variant='secondary' disabled={loading} onClick={() => act('received')}>
        Picked Up
      </Button>
    );
    if (order.status === 4) return (
      <Button size='sm' variant='active' disabled={loading} onClick={() => act('complete')}>
        Delivered
      </Button>
    );
    return null;
  }

  if (role === 'admin') return (
    <Button size='sm' variant='warn' disabled={loading} onClick={() => act('close')}>
      Force Close
    </Button>
  );

  return null;
}
