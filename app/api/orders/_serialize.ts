import type { ApiOrder } from '@iam/shared-types';

function serializeUser(u: any) {
  if (!u) return null;
  return { id: (u._id ?? u.id)?.toString(), username: u.username ?? '' };
}

function serializeProduct(p: any) {
  if (!p) return null;
  const image = p.image
    ? { id: (p.image._id ?? p.image.id ?? p.image)?.toString(), variants: p.image.variants ?? [] }
    : null;
  return {
    id:       (p._id ?? p.id)?.toString(),
    vendor:   serializeUser(p.vendor),
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image,
    createdAt: p.createdAt?.toISOString?.() ?? p.createdAt,
    updatedAt: p.updatedAt?.toISOString?.() ?? p.updatedAt,
  };
}

export function serializeOrder(doc: any): ApiOrder {
  const o = doc.toObject?.() ?? doc;
  return {
    id:        (o._id ?? o.id)?.toString(),
    customer:  serializeUser(o.customer)!,
    vendor:    serializeUser(o.vendor)!,
    driver:    serializeUser(o.driver),
    items:     (o.items ?? []).map((item: any) => ({
      product:  serializeProduct(item.product)!,
      quantity: item.quantity,
    })),
    address:   o.address,
    total:     o.total,
    status:    o.status,
    confirmed: o.confirmed?.toISOString?.() ?? o.confirmed ?? null,
    pickup:    o.pickup?.toISOString?.() ?? o.pickup ?? null,
    accepted:  o.accepted?.toISOString?.() ?? o.accepted ?? null,
    ready:     o.ready?.toISOString?.() ?? o.ready ?? null,
    arrived:   o.arrived?.toISOString?.() ?? o.arrived ?? null,
    received:  o.received?.toISOString?.() ?? o.received ?? null,
    delivered: o.delivered?.toISOString?.() ?? o.delivered ?? null,
    closed:    o.closed?.toISOString?.() ?? o.closed ?? null,
    createdAt: o.createdAt?.toISOString?.() ?? o.createdAt,
    updatedAt: o.updatedAt?.toISOString?.() ?? o.updatedAt,
  };
}

export const orderPopulate = [
  { path: 'customer', select: '_id username' },
  { path: 'vendor',   select: '_id username' },
  { path: 'driver',   select: '_id username' },
  { path: 'items.product', model: 'Product',
    populate: { path: 'image', select: '_id variants' } },
];
