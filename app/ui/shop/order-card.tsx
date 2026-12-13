'use client';

import { useState } from 'react';
import OrderItems from './order-items';
import OrderProcessButton from './order-process-button';
import { getOrderStatusMessage } from '@iam/shared-types';
import type { ApiOrder, OrderStatus, UserRole } from '@iam/shared-types';

interface OrderCardProps {
  order: ApiOrder;
  currentUserId: string;
  currentUserRole: UserRole;
}

function deriveRole(
  order: ApiOrder,
  userId: string,
  userRole: UserRole,
): 'customer' | 'vendor' | 'driver' | 'admin' | null {
  if (userRole === 'admin') return 'admin';
  if (order.vendor.id === userId) return 'vendor';
  if (order.customer.id === userId) return 'customer';
  if (order.driver?.id === userId) return 'driver';
  if (!order.driver && userRole === 'driver') return 'driver';
  return null;
}

const STATUS_COLORS: Record<number, string> = {
  0: 'text-amber-400',
  1: 'text-blue-400',
  2: 'text-sky-400',
  3: 'text-cyan-400',
  4: 'text-teal-400',
  5: 'text-green-400',
  6: 'text-gray-500',
};

export default function OrderCard({ order: initialOrder, currentUserId, currentUserRole }: OrderCardProps) {
  const [order, setOrder] = useState(initialOrder);
  const role = deriveRole(order, currentUserId, currentUserRole);
  const statusMsg = getOrderStatusMessage(order.status as OrderStatus, order.driver?.username);

  return (
    <div className='flex flex-col gap-3 p-4 rounded-xl bg-gray-900 border border-gray-800'>
      {/* Party row: vendor → driver → customer */}
      <div className='flex items-center gap-1.5 text-sm flex-wrap'>
        <span className='text-white font-medium'>{order.vendor.username}</span>
        <span className='text-gray-600'>→</span>
        {order.driver && (
          <>
            <span className='text-gray-300'>{order.driver.username}</span>
            <span className='text-gray-600'>→</span>
          </>
        )}
        <span className='text-gray-300'>{order.customer.username}</span>
      </div>

      {/* Status */}
      <p className={`text-sm font-medium ${STATUS_COLORS[order.status] ?? 'text-gray-400'}`}>
        {statusMsg}
      </p>

      {/* Items */}
      <OrderItems items={order.items} />

      {/* Delivery address */}
      {order.address && (
        <p className='text-xs text-gray-500'>
          {order.address.address1}, {order.address.city}, {order.address.state} {order.address.zip}
        </p>
      )}

      {/* Action button */}
      {role && (
        <div className='flex justify-end pt-1'>
          <OrderProcessButton order={order} role={role} onOrderUpdated={setOrder} />
        </div>
      )}
    </div>
  );
}
