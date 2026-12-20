'use server';

import { connectToDatabase } from '@/app/lib/mongoose';
import { requireAuth } from '@/app/lib/utils/auth';
import { OrderModel, ProductModel } from '@iam/db';
import '@iam/db';
import type { CartItem } from '@/app/eats/ui/shop/cart-context';
import type { ApiOrder, OrderAddress } from '@iam/shared-types';
import { isValidObjectId } from '@iam/shared-types';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';

export type SubmitOrderResult = { order: ApiOrder } | { error: string };

export async function submitOrder(
  items: CartItem[],
  vendorId: string,
  address: OrderAddress,
): Promise<SubmitOrderResult> {
  try {
    const user = await requireAuth();
    await connectToDatabase();

    if (!isValidObjectId(vendorId)) return { error: 'Invalid vendor.' };
    if (!items.length) return { error: 'Cart is empty.' };

    const productIds = items.map(i => i.product.id);
    const productDocs = await ProductModel.find({ _id: { $in: productIds } }).lean();
    if (productDocs.length !== productIds.length)
      return { error: 'One or more products no longer available.' };

    const wrongVendor = (productDocs as any[]).some(p => p.vendor?.toString() !== vendorId);
    if (wrongVendor) return { error: 'All products must belong to the selected vendor.' };

    const priceMap = new Map(productDocs.map((p: any) => [p._id.toString(), p.price as number]));
    const total = items.reduce((sum, { product, quantity }) =>
      sum + (priceMap.get(product.id) ?? 0) * quantity, 0);

    const doc = await OrderModel.create({
      customer: user.id,
      vendor:   vendorId,
      items:    items.map(({ product, quantity }) => ({ product: product.id, quantity })),
      address,
      total,
      status: 0,
    });

    const populated = await OrderModel.findById(doc._id).populate(orderPopulate as any);
    if (!populated) return { error: 'Failed to load created order.' };
    const order = serializeOrder(populated);
    import('@/app/api/socket/io').then(({ emitToRoom }) =>
      emitToRoom('order:new', order, `user:${vendorId}`)
    ).catch((err) => console.warn('[socket] order:new emit failed:', err instanceof Error ? err.message : err));
    return { order };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[submitOrder]', err);
    return { error: 'Failed to place order.' };
  }
}
