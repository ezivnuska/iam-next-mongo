'use server';

import { connectToDatabase } from '@/app/lib/mongoose';
import { requireAuth } from '@/app/lib/utils/auth';
import OrderModel from '@/app/lib/models/order';
import ProductModel from '@/app/lib/models/product';
import '@/app/lib/models/user';
import type { CartItem } from '@/app/ui/shop/cart-context';
import type { ApiOrder, OrderAddress } from '@iam/shared-types';

const orderPopulate = [
  { path: 'customer', select: '_id username' },
  { path: 'vendor',   select: '_id username' },
  { path: 'driver',   select: '_id username' },
  { path: 'items.product', model: 'Product',
    populate: { path: 'image', select: '_id variants' } },
] as const;

function serializeOrder(doc: any): ApiOrder {
  const o = doc.toObject?.() ?? doc;
  return {
    id:        o._id.toString(),
    customer:  { id: o.customer._id.toString(), username: o.customer.username },
    vendor:    { id: o.vendor._id.toString(),   username: o.vendor.username },
    driver:    o.driver ? { id: o.driver._id.toString(), username: o.driver.username } : null,
    items: (o.items ?? []).map((item: any) => ({
      quantity: item.quantity,
      product: {
        id:       item.product._id.toString(),
        vendor:   { id: item.product.vendor?.toString() ?? '', username: '' },
        title:    item.product.title,
        blurb:    item.product.blurb,
        desc:     item.product.desc,
        price:    item.product.price,
        category: item.product.category,
        image:    item.product.image
          ? { id: item.product.image._id.toString(), variants: item.product.image.variants ?? [] }
          : null,
        createdAt: item.product.createdAt?.toISOString() ?? '',
        updatedAt: item.product.updatedAt?.toISOString() ?? '',
      },
    })),
    address:   o.address,
    total:     o.total,
    status:    o.status,
    confirmed: o.confirmed?.toISOString() ?? null,
    pickup:    o.pickup?.toISOString() ?? null,
    accepted:  o.accepted?.toISOString() ?? null,
    ready:     o.ready?.toISOString() ?? null,
    arrived:   o.arrived?.toISOString() ?? null,
    received:  o.received?.toISOString() ?? null,
    delivered: o.delivered?.toISOString() ?? null,
    closed:    o.closed?.toISOString() ?? null,
    createdAt: o.createdAt?.toISOString() ?? '',
    updatedAt: o.updatedAt?.toISOString() ?? '',
  };
}

export type SubmitOrderResult = { order: ApiOrder } | { error: string };

export async function submitOrder(
  items: CartItem[],
  vendorId: string,
  address: OrderAddress,
): Promise<SubmitOrderResult> {
  try {
    const user = await requireAuth();
    await connectToDatabase();

    const productIds = items.map(i => i.product.id);
    const productDocs = await ProductModel.find({ _id: { $in: productIds } }).lean();
    if (productDocs.length !== productIds.length)
      return { error: 'One or more products no longer available.' };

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
    return { order: serializeOrder(populated) };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[submitOrder]', err);
    return { error: 'Failed to place order.' };
  }
}
