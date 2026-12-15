if (typeof window !== 'undefined') throw new Error('Server-only module')

import mongoose, { Schema, model, Model, Types, Document } from 'mongoose'

export interface OrderAddressDoc {
  address1: string
  city: string
  state: string
  zip: string
}

export interface OrderItemDoc {
  product: Types.ObjectId
  quantity: number
}

export interface OrderDocument extends Document {
  _id: Types.ObjectId
  customer: Types.ObjectId
  vendor: Types.ObjectId
  driver?: Types.ObjectId | null
  items: OrderItemDoc[]
  address: OrderAddressDoc
  total: number
  status: number
  confirmed?: Date | null
  pickup?: Date | null
  accepted?: Date | null
  ready?: Date | null
  arrived?: Date | null
  received?: Date | null
  delivered?: Date | null
  closed?: Date | null
  createdAt: Date
  updatedAt: Date
}

const OrderItemSchema = new Schema<OrderItemDoc>(
  {
    product:  { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
)

const OrderAddressSchema = new Schema<OrderAddressDoc>(
  {
    address1: { type: String, required: true },
    city:     { type: String, required: true },
    state:    { type: String, required: true },
    zip:      { type: String, required: true },
  },
  { _id: false }
)

const OrderSchema = new Schema<OrderDocument>(
  {
    customer:  { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vendor:    { type: Schema.Types.ObjectId, ref: 'User', required: true },
    driver:    { type: Schema.Types.ObjectId, ref: 'User', default: null },
    items:     { type: [OrderItemSchema], required: true },
    address:   { type: OrderAddressSchema, required: true },
    total:     { type: Number, required: true },
    status:    { type: Number, default: 0 },
    confirmed: { type: Date, default: null },
    pickup:    { type: Date, default: null },
    accepted:  { type: Date, default: null },
    ready:     { type: Date, default: null },
    arrived:   { type: Date, default: null },
    received:  { type: Date, default: null },
    delivered: { type: Date, default: null },
    closed:    { type: Date, default: null },
  },
  { timestamps: true, bufferCommands: false }
)

OrderSchema.index({ customer: 1, createdAt: -1 })
OrderSchema.index({ vendor: 1, createdAt: -1 })
OrderSchema.index({ driver: 1, createdAt: -1 })
OrderSchema.index({ status: 1, driver: 1, createdAt: -1 })

const OrderModel: Model<OrderDocument> =
  mongoose.models.Order || model<OrderDocument>('Order', OrderSchema)

export default OrderModel
