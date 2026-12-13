// api/routes/mobile/products.ts
// GET    /api/mobile/products             — list all products
// GET    /api/mobile/products/:vendorId   — list by vendor
// GET    /api/mobile/product/:id          — get single product
// POST   /api/mobile/product             — create product (vendor/admin only)
// PATCH  /api/mobile/product/:id         — update product (owner/admin only)
// DELETE /api/mobile/product/:id         — delete product (owner/admin only)

import { Hono } from 'hono'
import { ZodError } from 'zod'
import { authMiddleware, TokenPayload } from '../../middleware/auth'
import { connectToDatabase } from '@/app/lib/mongoose'
import ProductModel from '@/app/lib/models/product'
import ImageModel from '@/app/lib/models/image'
import '@/app/lib/models/user'
import { isValidObjectId } from '@iam/shared-types'
import { createProductSchema, updateProductSchema } from '../../lib/schemas/product'

const products = new Hono<{ Variables: { token: TokenPayload } }>()

function serializeProduct(doc: any) {
  const p = doc._id ? doc.toObject?.() ?? doc : doc
  const id = (p._id ?? p.id)?.toString()
  const vendor = p.vendor
    ? { id: (p.vendor._id ?? p.vendor.id ?? p.vendor)?.toString(), username: p.vendor.username ?? '' }
    : null
  const image = p.image
    ? { id: (p.image._id ?? p.image.id ?? p.image)?.toString(), variants: p.image.variants ?? [] }
    : null
  return {
    id,
    vendor,
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image,
    createdAt: p.createdAt?.toISOString?.() ?? p.createdAt,
    updatedAt: p.updatedAt?.toISOString?.() ?? p.updatedAt,
  }
}

const populateOptions = [
  { path: 'vendor', select: '_id username' },
  { path: 'image',  select: '_id variants' },
]

products.get('/api/mobile/products', async (c) => {
  try {
    await connectToDatabase()
    const docs = await ProductModel.find({}).populate(populateOptions).lean()
    return c.json({ products: docs.map(serializeProduct) })
  } catch (err) {
    console.error('[mobile/products GET]', err)
    return c.json({ error: 'Failed to fetch products' }, 500)
  }
})

products.get('/api/mobile/products/:vendorId', async (c) => {
  const { vendorId } = c.req.param()
  if (!isValidObjectId(vendorId)) return c.json({ error: 'Invalid vendor ID' }, 400)
  try {
    await connectToDatabase()
    const docs = await ProductModel.find({ vendor: vendorId }).populate(populateOptions).lean()
    return c.json({ products: docs.map(serializeProduct) })
  } catch (err) {
    console.error('[mobile/products/:vendorId GET]', err)
    return c.json({ error: 'Failed to fetch products' }, 500)
  }
})

products.get('/api/mobile/product/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid product ID' }, 400)
  try {
    await connectToDatabase()
    const doc = await ProductModel.findById(id).populate(populateOptions).lean()
    if (!doc) return c.json({ error: 'Product not found' }, 404)
    return c.json({ product: serializeProduct(doc) })
  } catch (err) {
    console.error('[mobile/product/:id GET]', err)
    return c.json({ error: 'Failed to fetch product' }, 500)
  }
})

products.post('/api/mobile/product', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'vendor' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const body = createProductSchema.parse(await c.req.json())
    if (body.imageId) {
      await connectToDatabase()
      const img = await ImageModel.findById(body.imageId).lean()
      if (!img) return c.json({ error: 'Image not found' }, 404)
    } else {
      await connectToDatabase()
    }
    const doc = await ProductModel.create({
      vendor:   token.id,
      title:    body.title,
      price:    body.price,
      blurb:    body.blurb,
      desc:     body.desc,
      category: body.category,
      image:    body.imageId ?? null,
    })
    await doc.populate(populateOptions)
    return c.json({ product: serializeProduct(doc) }, 201)
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/product POST]', err)
    return c.json({ error: 'Failed to create product' }, 500)
  }
})

products.patch('/api/mobile/product/:id', authMiddleware, async (c) => {
  const token = c.get('token')
  const { id } = c.req.param()
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid product ID' }, 400)
  try {
    const body = updateProductSchema.parse(await c.req.json())
    await connectToDatabase()
    const existing = await ProductModel.findById(id).lean()
    if (!existing) return c.json({ error: 'Product not found' }, 404)
    if (existing.vendor.toString() !== token.id && token.role !== 'admin')
      return c.json({ error: 'Forbidden' }, 403)
    const updates: Record<string, unknown> = {}
    if (body.title    !== undefined) updates.title    = body.title
    if (body.price    !== undefined) updates.price    = body.price
    if (body.blurb    !== undefined) updates.blurb    = body.blurb
    if (body.desc     !== undefined) updates.desc     = body.desc
    if (body.category !== undefined) updates.category = body.category
    if (body.imageId  !== undefined) updates.image    = body.imageId
    const doc = await ProductModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).populate(populateOptions)
    if (!doc) return c.json({ error: 'Product not found' }, 404)
    return c.json({ product: serializeProduct(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/product/:id PATCH]', err)
    return c.json({ error: 'Failed to update product' }, 500)
  }
})

products.delete('/api/mobile/product/:id', authMiddleware, async (c) => {
  const token = c.get('token')
  const { id } = c.req.param()
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid product ID' }, 400)
  try {
    await connectToDatabase()
    const existing = await ProductModel.findById(id).lean()
    if (!existing) return c.json({ error: 'Product not found' }, 404)
    if (existing.vendor.toString() !== token.id && token.role !== 'admin')
      return c.json({ error: 'Forbidden' }, 403)
    await ProductModel.findByIdAndDelete(id)
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/product/:id DELETE]', err)
    return c.json({ error: 'Failed to delete product' }, 500)
  }
})

export default products
