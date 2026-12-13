import { z } from 'zod'
import { objectIdSchema, avatarSchema } from './common'

// ── Requests ──────────────────────────────────────────────────────────────────

export const createProductSchema = z.object({
  title:    z.string().min(1).max(200),
  price:    z.number().positive(),
  blurb:    z.string().max(300).optional(),
  desc:     z.string().max(5000).optional(),
  category: z.string().max(100).optional(),
  imageId:  objectIdSchema.optional(),
})

export const updateProductSchema = createProductSchema.partial().extend({
  imageId: objectIdSchema.optional(),
})

// ── Responses ─────────────────────────────────────────────────────────────────

export const productSchema = z.object({
  id:       z.string(),
  vendor:   z.object({ id: z.string(), username: z.string() }),
  title:    z.string(),
  blurb:    z.string().optional(),
  desc:     z.string().optional(),
  price:    z.number(),
  category: z.string().optional(),
  image:    avatarSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
})

// ── Inferred types ────────────────────────────────────────────────────────────

export type CreateProductRequest = z.infer<typeof createProductSchema>
export type UpdateProductRequest = z.infer<typeof updateProductSchema>
export type ProductResponse = z.infer<typeof productSchema>
