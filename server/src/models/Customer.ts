import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomer extends Document {
  name: string;
  mobile: string;
  createdAt: Date;
}

const customerSchema = new Schema<ICustomer>({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  mobile: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    match: [/^\d{10}$/, 'Mobile number must be exactly 10 digits'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
