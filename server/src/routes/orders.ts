import { FastifyInstance } from 'fastify';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { ORDER_STATUSES, Order, OrderStatus } from '../models/Order';
import { Service } from '../models/Service';
import { escapeRegex, validateInput } from '../utils/validate';

const orderItemInputSchema = z.object({
  serviceId: z.string().min(1, 'Service ID is required'),
  qty: z.number().int('Quantity must be an integer').min(1, 'Minimum quantity is 1'),
  priceInr: z
    .number()
    .int('Price must be a whole INR amount')
    .min(0, 'Price cannot be negative'),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(1, 'Customer name is required').max(100),
  customerMobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
  deliveryDate: z.string().min(1, 'Delivery date is required'),
  items: z.array(orderItemInputSchema).min(1, 'Select at least one service'),
});

const updateStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

const analyticsQuerySchema = z.object({
  period: z.enum(['monthly', 'yearly']).default('monthly'),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

async function generateDailyOrderNumber(): Promise<string> {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const prefix = `${yyyy}${mm}${dd}`;

  const latest = await Order.findOne({
    orderNumber: { $regex: new RegExp(`^${prefix}-`) },
  })
    .sort({ orderNumber: -1 })
    .select('orderNumber')
    .lean();

  let nextSeq = 1;
  if (latest?.orderNumber) {
    const parts = latest.orderNumber.split('-');
    const lastSeq = Number.parseInt(parts[1] || '0', 10);
    if (!Number.isNaN(lastSeq)) {
      nextSeq = lastSeq + 1;
    }
  }

  return `${prefix}-${String(nextSeq).padStart(3, '0')}`;
}

export async function orderRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get('/api/orders', async (request, reply) => {
    const query = request.query as { search?: string; status?: string };
    const search = (query.search || '').trim();
    const status = (query.status || '').trim();

    const filter: Record<string, unknown> = {};

    if (status && ORDER_STATUSES.includes(status as OrderStatus)) {
      filter.status = status;
    }

    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [
        { orderNumber: regex },
        { customerName: regex },
        { customerMobile: regex },
      ];
    }

    const [orders, groupedCounts] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).lean(),
      Order.aggregate<{ _id: OrderStatus; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const counts: Record<'All' | OrderStatus, number> = {
      All: 0,
      New: 0,
      'In Progress': 0,
      Ready: 0,
      Delivered: 0,
    };

    for (const row of groupedCounts) {
      if (row._id in counts) {
        counts[row._id] = row.count;
        counts.All += row.count;
      }
    }

    return reply.send({ orders, counts });
  });

  fastify.get('/api/orders/analytics', async (request, reply) => {
    const query = validateInput(analyticsQuerySchema, request.query, reply);
    if (!query) return;

    const now = new Date();
    const period = query.period;
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;

    const startDate =
      period === 'monthly'
        ? new Date(year, month - 1, 1, 0, 0, 0, 0)
        : new Date(year, 0, 1, 0, 0, 0, 0);
    const endDate =
      period === 'monthly'
        ? new Date(year, month, 1, 0, 0, 0, 0)
        : new Date(year + 1, 0, 1, 0, 0, 0, 0);

    const [periodOrders, inProgressOrders] = await Promise.all([
      Order.find({
        createdAt: { $gte: startDate, $lt: endDate },
      })
        .select('status totalInr createdAt items')
        .lean(),
      Order.find({ status: 'In Progress' })
        .select('deliveryDate items')
        .lean(),
    ]);

    const byStatus: Record<OrderStatus, { count: number; totalInr: number }> = {
      New: { count: 0, totalInr: 0 },
      'In Progress': { count: 0, totalInr: 0 },
      Ready: { count: 0, totalInr: 0 },
      Delivered: { count: 0, totalInr: 0 },
    };

    const totals = { count: 0, totalInr: 0 };

    const bucketCount =
      period === 'monthly' ? new Date(year, month, 0).getDate() : 12;

    const timeSeries = Array.from({ length: bucketCount }, (_, idx) => {
      const num = idx + 1;
      return {
        key: period === 'monthly' ? String(num).padStart(2, '0') : String(num),
        label: period === 'monthly' ? String(num) : MONTH_LABELS[idx],
        New: 0,
        'In Progress': 0,
        Ready: 0,
        Delivered: 0,
        totalCount: 0,
        totalInr: 0,
      };
    });

    const serviceMap = new Map<
      string,
      { serviceName: string; qty: number; revenueInr: number; orderCount: number }
    >();

    for (const order of periodOrders) {
      const status = order.status;
      if (status in byStatus) {
        byStatus[status].count += 1;
        byStatus[status].totalInr += order.totalInr;
      }
      totals.count += 1;
      totals.totalInr += order.totalInr;

      const created = new Date(order.createdAt);
      const bucketIdx =
        period === 'monthly' ? created.getDate() - 1 : created.getMonth();
      const bucket = timeSeries[bucketIdx];
      if (bucket) {
        if (status in byStatus) {
          bucket[status] += 1;
        }
        bucket.totalCount += 1;
        bucket.totalInr += order.totalInr;
      }

      const seenServicesInOrder = new Set<string>();
      for (const item of order.items) {
        const current = serviceMap.get(item.serviceName) ?? {
          serviceName: item.serviceName,
          qty: 0,
          revenueInr: 0,
          orderCount: 0,
        };
        current.qty += item.qty;
        current.revenueInr += item.qty * item.priceInr;
        if (!seenServicesInOrder.has(item.serviceName)) {
          current.orderCount += 1;
          seenServicesInOrder.add(item.serviceName);
        }
        serviceMap.set(item.serviceName, current);
      }
    }

    const serviceDemand = Array.from(serviceMap.values()).sort(
      (a, b) => b.qty - a.qty || b.revenueInr - a.revenueInr
    );

    // Live In-Process analysis: due soon (<= 2 days or overdue) vs on-track (> 2 days)
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
    let dueSoon = 0;
    let onTrack = 0;
    const inProgressSvcMap = new Map<
      string,
      { serviceName: string; qty: number; revenueInr: number }
    >();

    for (const order of inProgressOrders) {
      const due = new Date(order.deliveryDate);
      const dueMidnight = new Date(
        due.getUTCFullYear(),
        due.getUTCMonth(),
        due.getUTCDate()
      ).getTime();

      if (dueMidnight - todayMidnight <= twoDaysMs) {
        dueSoon += 1;
      } else {
        onTrack += 1;
      }

      for (const item of order.items) {
        const entry = inProgressSvcMap.get(item.serviceName) ?? {
          serviceName: item.serviceName,
          qty: 0,
          revenueInr: 0,
        };
        entry.qty += item.qty;
        entry.revenueInr += item.qty * item.priceInr;
        inProgressSvcMap.set(item.serviceName, entry);
      }
    }

    const inProgressServiceDistribution = Array.from(inProgressSvcMap.values()).sort(
      (a, b) => b.qty - a.qty || b.revenueInr - a.revenueInr
    );

    const series = timeSeries.map((point) => ({
      label: period === 'monthly' ? point.key : point.label,
      newCount: point.New,
      inProgressCount: point['In Progress'],
      readyCount: point.Ready,
      deliveredCount: point.Delivered,
    }));

    return reply.send({
      period,
      year,
      month,
      byStatus,
      totals,
      series,
      timeSeries,
      serviceDemand,
      inProgressBreakdown: {
        total: inProgressOrders.length,
        dueSoon,
        onTrack,
        serviceDistribution: inProgressServiceDistribution,
      },
    });
  });

  fastify.post('/api/orders', async (request, reply) => {
    const body = validateInput(createOrderSchema, request.body, reply);
    if (!body) return;

    const deliveryDate = new Date(body.deliveryDate);
    if (Number.isNaN(deliveryDate.getTime())) {
      return reply.code(400).send({ error: 'Invalid delivery date' });
    }

    for (const item of body.items) {
      if (!mongoose.Types.ObjectId.isValid(item.serviceId)) {
        return reply.code(400).send({ error: 'Invalid service ID in items' });
      }
    }

    const serviceIds = body.items.map((item) => new mongoose.Types.ObjectId(item.serviceId));
    const services = await Service.find({ _id: { $in: serviceIds } }).lean();
    const serviceMap = new Map(services.map((s) => [s._id.toString(), s]));

    const resolvedItems = [];
    let totalInr = 0;

    for (const item of body.items) {
      const svc = serviceMap.get(item.serviceId);
      if (!svc) {
        return reply.code(400).send({ error: 'One or more selected services no longer exist' });
      }
      totalInr += item.qty * item.priceInr;
      resolvedItems.push({
        serviceId: svc._id,
        serviceName: svc.name,
        qty: item.qty,
        priceInr: item.priceInr,
      });
    }

    let customer = await Customer.findOne({ mobile: body.customerMobile });
    if (!customer) {
      customer = await Customer.create({
        name: body.customerName,
        mobile: body.customerMobile,
      });
    } else if (customer.name !== body.customerName) {
      customer.name = body.customerName;
      await customer.save();
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const orderNumber = await generateDailyOrderNumber();
      try {
        const order = await Order.create({
          orderNumber,
          customerId: customer._id,
          customerName: customer.name,
          customerMobile: customer.mobile,
          items: resolvedItems,
          totalInr,
          deliveryDate,
          status: 'New',
        });

        return reply.code(201).send({ order });
      } catch (err: unknown) {
        const isDuplicateKey =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: number }).code === 11000;
        if (!isDuplicateKey || attempt === 2) {
          throw err;
        }
      }
    }

    return reply.code(500).send({ error: 'Failed to generate unique order number' });
  });

  fastify.patch('/api/orders/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return reply.code(400).send({ error: 'Invalid order ID' });
    }

    const body = validateInput(updateStatusSchema, request.body, reply);
    if (!body) return;

    const order = await Order.findByIdAndUpdate(
      id,
      { $set: { status: body.status } },
      { new: true, runValidators: true }
    );

    if (!order) {
      return reply.code(404).send({ error: 'Order not found' });
    }

    return reply.send({ order });
  });
}
