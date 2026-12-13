'use server';

import { connectToDatabase } from '@/app/lib/mongoose';
import { requireAuth } from '@/app/lib/utils/auth';
import { uploadFile } from '@/app/lib/actions/upload';
import ProductModel from '@/app/lib/models/product';
import '@/app/lib/models/user';
import type { ApiProduct } from '@iam/shared-types';

function serializeProduct(doc: any): ApiProduct {
  const p = doc.toObject?.() ?? doc;
  return {
    id:       p._id.toString(),
    vendor:   { id: (p.vendor._id ?? p.vendor).toString(), username: p.vendor.username ?? '' },
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image:    p.image ? { id: p.image._id.toString(), variants: p.image.variants ?? [] } : null,
    createdAt: p.createdAt?.toISOString() ?? '',
    updatedAt: p.updatedAt?.toISOString() ?? '',
  };
}

const populateOptions = [
  { path: 'vendor', select: '_id username' },
  { path: 'image',  select: '_id variants' },
];

export type ProductActionResult = { product: ApiProduct } | { error: string };

export async function createProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const user = await requireAuth();
    if (user.role !== 'vendor' && user.role !== 'admin')
      return { error: 'Only vendors can create products.' };

    const title    = formData.get('title')?.toString().trim();
    const price    = Number(formData.get('price'));
    const blurb    = formData.get('blurb')?.toString().trim() || undefined;
    const desc     = formData.get('desc')?.toString().trim()  || undefined;
    const category = formData.get('category')?.toString().trim() || undefined;
    const imageFile = formData.get('image') instanceof File
      ? (formData.get('image') as File)
      : null;

    if (!title) return { error: 'Title is required.' };
    if (!price || price <= 0) return { error: 'A positive price is required.' };

    await connectToDatabase();

    let imageId: string | undefined;
    if (imageFile && imageFile.size > 0) {
      const uploaded = await uploadFile(imageFile);
      imageId = uploaded.id;
    }

    const doc = await ProductModel.create({
      vendor:   user.id,
      title,
      price,
      blurb,
      desc,
      category,
      image: imageId ?? null,
    });

    await doc.populate(populateOptions);
    return { product: serializeProduct(doc) };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[createProduct]', err);
    return { error: err.message ?? 'Failed to create product.' };
  }
}

export async function updateProduct(id: string, formData: FormData): Promise<ProductActionResult> {
  try {
    const user = await requireAuth();

    await connectToDatabase();
    const existing = await ProductModel.findById(id).lean() as any;
    if (!existing) return { error: 'Product not found.' };
    if (existing.vendor.toString() !== user.id && user.role !== 'admin')
      return { error: 'Forbidden.' };

    const title    = formData.get('title')?.toString().trim();
    const price    = Number(formData.get('price'));
    const blurb    = formData.get('blurb')?.toString().trim() || undefined;
    const desc     = formData.get('desc')?.toString().trim()  || undefined;
    const category = formData.get('category')?.toString().trim() || undefined;
    const imageFile = formData.get('image') instanceof File
      ? (formData.get('image') as File)
      : null;
    const removeImage = formData.get('removeImage') === 'true';

    if (!title) return { error: 'Title is required.' };
    if (!price || price <= 0) return { error: 'A positive price is required.' };

    const updates: Record<string, unknown> = { title, price, blurb, desc, category };

    if (removeImage) {
      updates.image = null;
    } else if (imageFile && imageFile.size > 0) {
      const uploaded = await uploadFile(imageFile);
      updates.image = uploaded.id;
    }

    const doc = await ProductModel
      .findByIdAndUpdate(id, { $set: updates }, { new: true })
      .populate(populateOptions);

    if (!doc) return { error: 'Product not found.' };
    return { product: serializeProduct(doc) };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[updateProduct]', err);
    return { error: err.message ?? 'Failed to update product.' };
  }
}

export async function deleteProduct(id: string): Promise<{ ok: true } | { error: string }> {
  try {
    const user = await requireAuth();
    await connectToDatabase();
    const existing = await ProductModel.findById(id).lean() as any;
    if (!existing) return { error: 'Product not found.' };
    if (existing.vendor.toString() !== user.id && user.role !== 'admin')
      return { error: 'Forbidden.' };
    await ProductModel.findByIdAndDelete(id);
    return { ok: true };
  } catch (err: any) {
    if (err?.name === 'UnauthorizedError') return { error: 'Not signed in.' };
    console.error('[deleteProduct]', err);
    return { error: 'Failed to delete product.' };
  }
}
