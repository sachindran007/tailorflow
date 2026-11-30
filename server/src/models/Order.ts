import mongoose, { Document, Schema, Types } from 'mongoose';

export const ORDER_STATUSES = ['New', 'In Progress', 'Ready', 'Delivered'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrderItem {
  serviceId: Types.ObjectId;
  serviceName: string;
  qty: number;
  priceInr: number;
}

export interface IOrder extends Document {
  orderNumber: string;
  customerId: Types.ObjectId;
  customerName: string;
  customerMobile: string;
  items: IOrderItem[];
  totalInr: number;
  deliveryDate: Date;
  status: OrderStatus;
  createdAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be an integer',
      },
    },
    priceInr: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Item price must be an integer',
      },
    },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>({
  orderNumber: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  customerId: {
    type: Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
  },
  customerName: {
    type: String,
    required: true,
    trim: true,
  },
  customerMobile: {
    type: String,
    required: true,
    trim: true,
  },
  items: {
    type: [orderItemSchema],
    required: true,
    validate: {
      validator: (val: IOrderItem[]) => Array.isArray(val) && val.length > 0,
      message: 'Order must contain at least one service item',
    },
  },
  totalInr: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Total must be an integer',
    },
  },
  deliveryDate: {
    type: Date,
    required: true,
  },
  status: {
    type: String,
    enum: ORDER_STATUSES,
    default: 'New',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
