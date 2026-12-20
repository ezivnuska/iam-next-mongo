'use client';

import { useState, useEffect } from 'react';
import OrderItems from './order-items';
import OrderProcessButton from './order-process-button';
import { getOrderStatusMessage } from '@iam/shared-types';
import type { ApiOrder, OrderStatus, UserRole } from '@iam/shared-types';
import { useSocket } from '@/app/lib/providers/socket-provider';

interface OrderCardProps {
  order: ApiOrder;
  currentUserId: string;
  currentUserRole: UserRole;
}

function deriveRole(order: ApiOrder, userId: string, userRole: UserRole) {
  if (userRole === 'admin')              return 'admin'   as const;
  if (order.vendor.id === userId)        return 'vendor'  as const;
  if (order.customer.id === userId)      return 'customer' as const;
  if (order.driver?.id === userId)       return 'driver'  as const;
  if (!order.driver && userRole === 'driver') return 'driver' as const;
  return null;
}

const STATUS_COLORS: Record<number, string> = {
  0: 'text-amber-400', 1: 'text-blue-400',  2: 'text-sky-400',
  3: 'text-cyan-400',  4: 'text-teal-400',  5: 'text-green-400',
  6: 'text-gray-500',
};

export default function OrderCard({ order: initialOrder, currentUserId, currentUserRole }: OrderCardProps) {
  const [order, setOrder] = useState(initialOrder);
  const { socket, isRegistered } = useSocket();
  const role = deriveRole(order, currentUserId, currentUserRole);
  const statusMsg = getOrderStatusMessage(order.status as OrderStatus, order.driver?.username);

  useEffect(() => {
    if (!socket || !isRegistered) return;
    socket.emit('order:subscribe', { orderId: order.id });
    const handler = (updated: ApiOrder) => {
      if (updated.id === order.id) setOrder(updated);
    };
    socket.on('order:updated', handler);
    return () => {
      socket.off('order:updated', handler);
      socket.emit('order:unsubscribe', { orderId: order.id });
    };
  }, [socket, isRegistered, order.id, order.driver?.id]);

  return (
    <div className='flex flex-col gap-3 p-4 rounded-xl bg-gray-900 border border-gray-800'>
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

      <p className={`text-sm font-medium ${STATUS_COLORS[order.status] ?? 'text-gray-400'}`}>{statusMsg}</p>

      <OrderItems items={order.items} />

      {order.address && (
        <p className='text-xs text-gray-500'>
          {order.address.address1}, {order.address.city}, {order.address.state} {order.address.zip}
        </p>
      )}

      {role && (
        <div className='flex justify-end pt-1'>
          <OrderProcessButton order={order} role={role} onOrderUpdated={setOrder} />
        </div>
      )}
    </div>
  );
}
