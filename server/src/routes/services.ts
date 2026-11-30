import { FastifyInstance } from 'fastify';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Service } from '../models/Service';
import { escapeRegex, validateInput } from '../utils/validate';

const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required').max(80),
  priceInr: z
    .number()
    .int('Price must be a whole INR amount')
    .min(0, 'Price cannot be negative'),
});

const updateServiceSchema = z
  .object({
    name: z.string().trim().min(1, 'Service name cannot be empty').max(80).optional(),
    priceInr: z
      .number()
      .int('Price must be a whole INR amount')
      .min(0, 'Price cannot be negative')
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.priceInr !== undefined ||
      data.isActive !== undefined,
    { message: 'Provide at least one field to update' }
  );

export async function serviceRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get('/api/services', async (request, reply) => {
    const query = request.query as { activeOnly?: string };
    const filter = query.activeOnly === 'true' ? { isActive: true } : {};

    const services = await Service.find(filter).sort({ name: 1 }).lean();
    return reply.send({ services });
  });

  fastify.post('/api/services', async (request, reply) => {
    const body = validateInput(createServiceSchema, request.body, reply);
    if (!body) return;

    const duplicate = await Service.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
    });
    if (duplicate) {
      return reply.code(409).send({ error: 'A service with this name already exists' });
    }

    const service = await Service.create({
      name: body.name,
      priceInr: body.priceInr,
      isActive: true,
    });

    return reply.code(201).send({ service });
  });

  fastify.patch('/api/services/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return reply.code(400).send({ error: 'Invalid service ID' });
    }

    const body = validateInput(updateServiceSchema, request.body, reply);
    if (!body) return;

    if (body.name) {
      const duplicate = await Service.findOne({
        _id: { $ne: id },
        name: { $regex: new RegExp(`^${escapeRegex(body.name)}$`, 'i') },
      });
      if (duplicate) {
        return reply.code(409).send({ error: 'Another service already uses this name' });
      }
    }

    const service = await Service.findByIdAndUpdate(
      id,
      { $set: body },
      { new: true, runValidators: true }
    );

    if (!service) {
      return reply.code(404).send({ error: 'Service not found' });
    }

    return reply.send({ service });
  });
}
