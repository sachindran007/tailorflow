import mongoose, { Document, Schema } from 'mongoose';

export interface IService extends Document {
  name: string;
  priceInr: number;
  isActive: boolean;
}

const serviceSchema = new Schema<IService>({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  priceInr: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Price must be a whole INR integer',
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
});

export const Service = mongoose.model<IService>('Service', serviceSchema);
