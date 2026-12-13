if (typeof window !== 'undefined') throw new Error('Server-only module')

import mongoose, { Schema, model, Model, Types, Document } from 'mongoose'
import type { ImageDocument } from '@/app/lib/models/image'
import type { UserDocument } from '@iam/db'

export interface ProductDocument extends Document {
  _id: Types.ObjectId
  vendor: Types.ObjectId | UserDocument
  title: string
  blurb?: string
  desc?: string
  price: number
  category?: string
  image?: Types.ObjectId | ImageDocument | null
  createdAt: Date
  updatedAt: Date
}

const ProductSchema = new Schema<ProductDocument>(
  {
    vendor:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title:    { type: String, required: true },
    blurb:    { type: String },
    desc:     { type: String },
    price:    { type: Number, required: true },
    category: { type: String },
    image:    { type: Schema.Types.ObjectId, ref: 'Image', default: null },
  },
  { timestamps: true, bufferCommands: false }
)

const ProductModel: Model<ProductDocument> =
  mongoose.models.Product || model<ProductDocument>('Product', ProductSchema)

export default ProductModel
