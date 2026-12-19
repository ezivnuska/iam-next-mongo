import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/app/lib/mongoose';
import { getSessionUser } from '@/app/lib/utils/auth';
import { ProductModel } from '@iam/db';
import '@iam/db';
import { isValidObjectId } from '@iam/shared-types';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';
import { serializeProduct, productPopulate } from '../_serialize';

export const GET = withRateLimit(RATE_LIMITS.READ, async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
  try {
    await connectToDatabase();
    const doc = await ProductModel.findById(id).populate(productPopulate).lean();
    if (!doc) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ product: serializeProduct(doc as any) });
  } catch (err) {
    console.error('[GET /api/products/:id]', err);
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
})

export const PATCH = withRateLimit(RATE_LIMITS.MUTATION, async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectToDatabase();
    const existing = await ProductModel.findById(id).lean() as any;
    if (!existing) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    if (existing.vendor.toString() !== user.id && user.role !== 'admin')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || body.title.trim().length === 0 || body.title.length > 100)
        return NextResponse.json({ error: 'title must be a non-empty string (max 100 chars)' }, { status: 400 });
      updates.title = body.title.trim();
    }
    if (body.price !== undefined) {
      if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0 || body.price > 100000)
        return NextResponse.json({ error: 'price must be a number between 0 and 100000' }, { status: 400 });
      updates.price = body.price;
    }
    if (body.blurb !== undefined) {
      if (typeof body.blurb !== 'string' || body.blurb.length > 200)
        return NextResponse.json({ error: 'blurb must be a string (max 200 chars)' }, { status: 400 });
      updates.blurb = body.blurb;
    }
    if (body.desc !== undefined) {
      if (typeof body.desc !== 'string' || body.desc.length > 2000)
        return NextResponse.json({ error: 'desc must be a string (max 2000 chars)' }, { status: 400 });
      updates.desc = body.desc;
    }
    if (body.category !== undefined) {
      if (typeof body.category !== 'string' || body.category.length > 50)
        return NextResponse.json({ error: 'category must be a string (max 50 chars)' }, { status: 400 });
      updates.category = body.category;
    }
    if (body.imageId !== undefined) {
      if (!isValidObjectId(body.imageId))
        return NextResponse.json({ error: 'Invalid imageId' }, { status: 400 });
      updates.image = body.imageId;
    }

    const doc = await ProductModel
      .findByIdAndUpdate(id, { $set: updates }, { new: true })
      .populate(productPopulate);
    if (!doc) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ product: serializeProduct(doc as any) });
  } catch (err) {
    console.error('[PATCH /api/products/:id]', err);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
})

export const DELETE = withRateLimit(RATE_LIMITS.DESTRUCTIVE, async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectToDatabase();
    const existing = await ProductModel.findById(id).lean() as any;
    if (!existing) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    if (existing.vendor.toString() !== user.id && user.role !== 'admin')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await ProductModel.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/products/:id]', err);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
})
