import type { ApiProduct } from '@iam/shared-types';

export function serializeProduct(doc: any): ApiProduct {
  const p = doc.toObject?.() ?? doc;
  return {
    id:       (p._id ?? p.id)?.toString(),
    vendor:   p.vendor
      ? { id: (p.vendor._id ?? p.vendor.id ?? p.vendor)?.toString(), username: p.vendor.username ?? '' }
      : { id: '', username: '' },
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image:    p.image
      ? { id: (p.image._id ?? p.image.id ?? p.image)?.toString(), variants: p.image.variants ?? [] }
      : null,
    createdAt: p.createdAt?.toISOString?.() ?? p.createdAt ?? '',
    updatedAt: p.updatedAt?.toISOString?.() ?? p.updatedAt ?? '',
  };
}

export const productPopulate = [
  { path: 'vendor', select: '_id username' },
  { path: 'image',  select: '_id variants' },
];
