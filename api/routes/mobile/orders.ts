// api/routes/mobile/orders.ts
// GET  /api/mobile/orders/customer/:id  — customer's orders
// GET  /api/mobile/orders/vendor/:id    — vendor's orders
// GET  /api/mobile/orders/driver/:id    — driver's orders (assigned + available)
// GET  /api/mobile/orders/all           — all orders (admin only)
// POST /api/mobile/orders               — create order
// POST /api/mobile/orders/confirm       — vendor confirms (status 0→1)
// POST /api/mobile/orders/accept        — driver accepts (status 1→2)
// POST /api/mobile/orders/ready         — vendor marks ready
// POST /api/mobile/orders/arrived       — driver at pickup (status 2→3)
// POST /api/mobile/orders/received      — driver received items (status 3→4)
// POST /api/mobile/orders/complete      — delivery complete (status 4→5)
// POST /api/mobile/orders/close         — customer closes (status 5→6)
// DELETE /api/mobile/orders/:id         — delete order (admin only)

import { Hono } from 'hono'
import { ZodError } from 'zod'
import { authMiddleware, TokenPayload } from '../../middleware/auth'
import { connectToDatabase } from '@/app/lib/mongoose'
import OrderModel from '@/app/lib/models/order'
import ProductModel from '@/app/lib/models/product'
import '@/app/lib/models/user'
import { isValidObjectId } from '@iam/shared-types'
import {
  createOrderSchema,
  confirmOrderSchema,
  acceptOrderSchema,
  orderIdSchema,
} from '../../lib/schemas/order'

const orders = new Hono<{ Variables: { token: TokenPayload } }>()

// Reusable populate spec — same shape as web project's handlers
const orderPopulate = [
  { path: 'customer', select: '_id username address' },
  { path: 'vendor',   select: '_id username address' },
  { path: 'driver',   select: '_id username' },
  {
    path: 'items.product',
    model: 'Product',
    populate: { path: 'image', select: '_id variants' },
  },
]

function serializeUser(u: any) {
  if (!u) return null
  return { id: (u._id ?? u.id)?.toString(), username: u.username ?? '' }
}

function serializeProduct(p: any) {
  if (!p) return null
  const image = p.image
    ? { id: (p.image._id ?? p.image.id ?? p.image)?.toString(), variants: p.image.variants ?? [] }
    : null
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
  }
}

function serializeOrder(doc: any) {
  const o = doc.toObject?.() ?? doc
  const items = (o.items ?? []).map((item: any) => ({
    product:  serializeProduct(item.product),
    quantity: item.quantity,
  }))
  return {
    id:        (o._id ?? o.id)?.toString(),
    customer:  serializeUser(o.customer),
    vendor:    serializeUser(o.vendor),
    driver:    serializeUser(o.driver),
    items,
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
  }
}

async function populatedFind(query: Record<string, unknown>) {
  return OrderModel.find(query).sort({ createdAt: -1 }).populate(orderPopulate as any)
}

async function populatedFindById(id: string) {
  return OrderModel.findById(id).populate(orderPopulate as any)
}

// ── GET routes ────────────────────────────────────────────────────────────────

orders.get('/api/mobile/orders/all', authMiddleware, async (c) => {
  if (c.get('token').role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  try {
    await connectToDatabase()
    const docs = await populatedFind({})
    return c.json({ orders: docs.map(serializeOrder) })
  } catch (err) {
    console.error('[mobile/orders/all GET]', err)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

orders.get('/api/mobile/orders/customer/:id', authMiddleware, async (c) => {
  const { id } = c.req.param()
  const token = c.get('token')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid ID' }, 400)
  if (id !== token.id && token.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  try {
    await connectToDatabase()
    const docs = await populatedFind({ customer: id })
    return c.json({ orders: docs.map(serializeOrder) })
  } catch (err) {
    console.error('[mobile/orders/customer/:id GET]', err)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

orders.get('/api/mobile/orders/vendor/:id', authMiddleware, async (c) => {
  const { id } = c.req.param()
  const token = c.get('token')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid ID' }, 400)
  if (id !== token.id && token.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  try {
    await connectToDatabase()
    const docs = await populatedFind({ vendor: id })
    return c.json({ orders: docs.map(serializeOrder) })
  } catch (err) {
    console.error('[mobile/orders/vendor/:id GET]', err)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

orders.get('/api/mobile/orders/driver/:id', authMiddleware, async (c) => {
  const { id } = c.req.param()
  const token = c.get('token')
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid ID' }, 400)
  if (id !== token.id && token.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  try {
    await connectToDatabase()
    // Return orders assigned to this driver plus unassigned orders available to accept (status=1)
    const docs = await populatedFind({ $or: [{ driver: id }, { status: 1 }] })
    return c.json({ orders: docs.map(serializeOrder) })
  } catch (err) {
    console.error('[mobile/orders/driver/:id GET]', err)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

// ── POST /orders — create ─────────────────────────────────────────────────────

orders.post('/api/mobile/orders', authMiddleware, async (c) => {
  const token = c.get('token')
  try {
    const body = createOrderSchema.parse(await c.req.json())
    await connectToDatabase()

    // Fetch products to validate they exist and calculate total
    const productIds = body.items.map(i => i.productId)
    const productDocs = await ProductModel.find({ _id: { $in: productIds } }).lean()

    if (productDocs.length !== productIds.length)
      return c.json({ error: 'One or more products not found' }, 404)

    const productMap = new Map(productDocs.map(p => [p._id.toString(), p]))

    const items = body.items.map(({ productId, quantity }) => ({
      product:  productId,
      quantity,
    }))

    const total = body.items.reduce((sum, { productId, quantity }) => {
      const p = productMap.get(productId)
      return sum + (p ? p.price * quantity : 0)
    }, 0)

    const order = await OrderModel.create({
      customer: token.id,
      vendor:   body.vendorId,
      items,
      address:  body.address,
      total,
      status:   0,
    })

    const populated = await populatedFindById(order._id.toString())
    if (!populated) return c.json({ error: 'Failed to retrieve order' }, 500)
    return c.json({ order: serializeOrder(populated) }, 201)
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders POST]', err)
    return c.json({ error: 'Failed to create order' }, 500)
  }
})

// ── Status transition helpers ─────────────────────────────────────────────────

async function statusUpdate(id: string, update: Record<string, unknown>) {
  return OrderModel.findByIdAndUpdate(id, { $set: update }, { new: true }).populate(orderPopulate as any)
}

// ── POST status transitions ───────────────────────────────────────────────────

orders.post('/api/mobile/orders/confirm', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'vendor' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id, pickup } = confirmOrderSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { status: 1, confirmed: new Date(), ...(pickup ? { pickup: new Date(pickup) } : {}) })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/confirm POST]', err)
    return c.json({ error: 'Failed to confirm order' }, 500)
  }
})

orders.post('/api/mobile/orders/accept', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'driver' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id } = acceptOrderSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { status: 2, driver: token.id, accepted: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/accept POST]', err)
    return c.json({ error: 'Failed to accept order' }, 500)
  }
})

orders.post('/api/mobile/orders/ready', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'vendor' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id } = orderIdSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { ready: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/ready POST]', err)
    return c.json({ error: 'Failed to mark order ready' }, 500)
  }
})

orders.post('/api/mobile/orders/arrived', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'driver' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id } = orderIdSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { status: 3, arrived: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/arrived POST]', err)
    return c.json({ error: 'Failed to mark driver arrived' }, 500)
  }
})

orders.post('/api/mobile/orders/received', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'driver' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id } = orderIdSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { status: 4, received: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/received POST]', err)
    return c.json({ error: 'Failed to mark order received' }, 500)
  }
})

orders.post('/api/mobile/orders/complete', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'driver' && token.role !== 'admin')
    return c.json({ error: 'Forbidden' }, 403)
  try {
    const { id } = orderIdSchema.parse(await c.req.json())
    await connectToDatabase()
    const doc = await statusUpdate(id, { status: 5, delivered: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/complete POST]', err)
    return c.json({ error: 'Failed to complete order' }, 500)
  }
})

orders.post('/api/mobile/orders/close', authMiddleware, async (c) => {
  const token = c.get('token')
  try {
    const { id } = orderIdSchema.parse(await c.req.json())
    await connectToDatabase()
    const existing = await OrderModel.findById(id).lean()
    if (!existing) return c.json({ error: 'Order not found' }, 404)
    if (existing.customer.toString() !== token.id && token.role !== 'admin')
      return c.json({ error: 'Forbidden' }, 403)
    const doc = await statusUpdate(id, { status: 6, closed: new Date() })
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ order: serializeOrder(doc) })
  } catch (err) {
    if (err instanceof ZodError) return c.json({ error: err.errors[0].message }, 400)
    console.error('[mobile/orders/close POST]', err)
    return c.json({ error: 'Failed to close order' }, 500)
  }
})

// ── DELETE ────────────────────────────────────────────────────────────────────

orders.delete('/api/mobile/orders/:id', authMiddleware, async (c) => {
  const token = c.get('token')
  if (token.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  const { id } = c.req.param()
  if (!isValidObjectId(id)) return c.json({ error: 'Invalid order ID' }, 400)
  try {
    await connectToDatabase()
    const doc = await OrderModel.findByIdAndDelete(id)
    if (!doc) return c.json({ error: 'Order not found' }, 404)
    return c.json({ ok: true })
  } catch (err) {
    console.error('[mobile/orders/:id DELETE]', err)
    return c.json({ error: 'Failed to delete order' }, 500)
  }
})

export default orders
