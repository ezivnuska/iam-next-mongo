import { z } from 'zod'
import { objectIdSchema } from './common'

// ── Shared ────────────────────────────────────────────────────────────────────

export const orderAddressSchema = z.object({
  address1: z.string().min(1),
  city:     z.string().min(1),
  state:    z.string().min(1),
  zip:      z.string().min(1),
})

export const orderItemRequestSchema = z.object({
  productId: objectIdSchema,
  quantity:  z.number().int().positive(),
})

// ── Requests ──────────────────────────────────────────────────────────────────

export const createOrderSchema = z.object({
  vendorId: objectIdSchema,
  items:    z.array(orderItemRequestSchema).min(1),
  address:  orderAddressSchema,
})

export const confirmOrderSchema = z.object({
  id:     objectIdSchema,
  pickup: z.string().datetime().optional(),
})

export const acceptOrderSchema = z.object({
  id: objectIdSchema,
})

export const orderIdSchema = z.object({
  id: objectIdSchema,
})

// ── Inferred types ────────────────────────────────────────────────────────────

export type CreateOrderRequest = z.infer<typeof createOrderSchema>
export type ConfirmOrderRequest = z.infer<typeof confirmOrderSchema>
export type AcceptOrderRequest  = z.infer<typeof acceptOrderSchema>
export type OrderIdRequest      = z.infer<typeof orderIdSchema>
