import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/app/lib/mongoose';
import { ProductModel } from '@iam/db';
import '@iam/db';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';
import { serializeProduct, productPopulate } from './_serialize';

export const GET = withRateLimit(RATE_LIMITS.READ, async (_req) => {
  try {
    await connectToDatabase();
    const docs = await ProductModel.find({}).limit(200).populate(productPopulate).lean();
    return NextResponse.json({ products: (docs as any[]).map(serializeProduct) });
  } catch (err) {
    console.error('[GET /api/products]', err);
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
})
