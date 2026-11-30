import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { Order } from '../models/Order';
import { escapeRegex, validateInput } from '../utils/validate';

const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(100),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
});

export async function customerRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get('/api/customers', async (request, reply) => {
    const query = request.query as { search?: string };
    const search = (query.search || '').trim();

    const filter = search
      ? {
          $or: [
            { mobile: { $regex: escapeRegex(search), $options: 'i' } },
            { name: { $regex: escapeRegex(search), $options: 'i' } },
          ],
        }
      : {};

    const customers = await Customer.find(filter)
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const customerIds = customers.map((c) => c._id);
    const stats =
      customerIds.length > 0
        ? await Order.aggregate<{
            _id: unknown;
            orderCount: number;
            lastOrderDate: Date;
          }>([
            { $match: { customerId: { $in: customerIds } } },
            {
              $group: {
                _id: '$customerId',
                orderCount: { $sum: 1 },
                lastOrderDate: { $max: '$createdAt' },
              },
            },
          ])
        : [];

    const statsMap = new Map(
      stats.map((row) => [
        String(row._id),
        { orderCount: row.orderCount, lastOrderDate: row.lastOrderDate },
      ])
    );

    const enrichedCustomers = customers.map((customer) => {
      const stat = statsMap.get(String(customer._id));
      return {
        ...customer,
        orderCount: stat?.orderCount ?? 0,
        lastOrderDate: stat?.lastOrderDate ?? null,
      };
    });

    return reply.send({ customers: enrichedCustomers });
  });

  fastify.post('/api/customers', async (request, reply) => {
    const body = validateInput(createCustomerSchema, request.body, reply);
    if (!body) return;

    const existing = await Customer.findOne({ mobile: body.mobile });
    if (existing) {
      if (existing.name !== body.name) {
        existing.name = body.name;
        await existing.save();
      }
      return reply.send({ customer: existing, created: false });
    }

    const customer = await Customer.create({
      name: body.name,
      mobile: body.mobile,
    });

    return reply.code(201).send({ customer, created: true });
  });
}
