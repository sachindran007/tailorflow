import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { Customer } from './models/Customer';
import { Order, OrderStatus } from './models/Order';
import { Service } from './models/Service';
import { User } from './models/User';

const DEFAULT_SERVICES = [
  { name: 'Blouse', priceInr: 450 },
  { name: 'Lining Blouse', priceInr: 650 },
  { name: 'Shirt', priceInr: 500 },
  { name: 'Pant', priceInr: 600 },
  { name: 'Chudidar Set', priceInr: 850 },
  { name: 'Alteration', priceInr: 150 },
];

const DUMMY_CUSTOMERS = [
  { name: 'Priya Sharma', mobile: '9876501001' },
  { name: 'Ananya Iyer', mobile: '9876501002' },
  { name: 'Karthik Nair', mobile: '9876501003' },
  { name: 'Meena Krishnan', mobile: '9876501004' },
  { name: 'Rohan Verma', mobile: '9876501005' },
  { name: 'Divya Menon', mobile: '9876501006' },
  { name: 'Suresh Babu', mobile: '9876501007' },
  { name: 'Lakshmi Narayanan', mobile: '9876501008' },
  { name: 'Vikram Joshi', mobile: '9876501009' },
  { name: 'Sneha Patel', mobile: '9876501010' },
];

function formatDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function daysFromToday(offsetDays: number, hour = 11): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, hour, 30, 0, 0);
}

function utcMidnightFromToday(offsetDays: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays));
}

function dayInCurrentMonth(dayOfMonth: number, hour = 11): Date {
  const now = new Date();
  const clampedDay = Math.max(1, Math.min(dayOfMonth, now.getDate()));
  return new Date(now.getFullYear(), now.getMonth(), clampedDay, hour, 15, 0, 0);
}

interface DummyOrderSpec {
  customerMobile: string;
  status: OrderStatus;
  createdAt: Date;
  deliveryDate: Date;
  serialOffset: number;
  items: Array<{ serviceName: string; qty: number; priceInr?: number }>;
}

async function seed(): Promise<void> {
  await connectDB();

  // 1. Seed shop owner account
  const existingOwner = await User.findOne({ username: 'owner' });
  if (!existingOwner) {
    const passwordHash = await bcrypt.hash('tailor123', 10);
    await User.create({
      username: 'owner',
      passwordHash,
    });
    console.log('Created shop owner account (username: owner)');
  } else {
    console.log('Shop owner account already exists, skipping.');
  }

  // 2. Seed tailoring services
  for (const svc of DEFAULT_SERVICES) {
    await Service.updateOne(
      { name: svc.name },
      { $setOnInsert: { name: svc.name, priceInr: svc.priceInr, isActive: true } },
      { upsert: true }
    );
  }
  console.log(`Ensured ${DEFAULT_SERVICES.length} default tailoring services exist.`);

  const allServices = await Service.find().lean();
  const serviceMap = new Map(allServices.map((s) => [s.name, s]));

  // 3. Seed dummy customers
  for (const cust of DUMMY_CUSTOMERS) {
    await Customer.updateOne(
      { mobile: cust.mobile },
      { $setOnInsert: { name: cust.name, mobile: cust.mobile } },
      { upsert: true }
    );
  }
  const allCustomers = await Customer.find({
    mobile: { $in: DUMMY_CUSTOMERS.map((c) => c.mobile) },
  }).lean();
  const customerMap = new Map(allCustomers.map((c) => [c.mobile, c]));
  console.log(`Ensured ${allCustomers.length} dummy customers exist.`);

  // 4. Build realistic dummy orders across the current month and earlier months of this year
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const specs: DummyOrderSpec[] = [
    // New Orders (3)
    {
      customerMobile: '9876501001',
      status: 'New',
      createdAt: daysFromToday(0, 10),
      deliveryDate: utcMidnightFromToday(4),
      serialOffset: 1,
      items: [
        { serviceName: 'Lining Blouse', qty: 2 },
        { serviceName: 'Alteration', qty: 1 },
      ],
    },
    {
      customerMobile: '9876501003',
      status: 'New',
      createdAt: daysFromToday(0, 14),
      deliveryDate: utcMidnightFromToday(3),
      serialOffset: 2,
      items: [
        { serviceName: 'Shirt', qty: 2 },
        { serviceName: 'Pant', qty: 1 },
      ],
    },
    {
      customerMobile: '9876501006',
      status: 'New',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 1), 16),
      deliveryDate: utcMidnightFromToday(5),
      serialOffset: 1,
      items: [{ serviceName: 'Chudidar Set', qty: 1 }],
    },

    // In-Process Orders (5: mix of overdue, due soon, and on-track)
    {
      customerMobile: '9876501002',
      status: 'In Progress',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 4), 11),
      deliveryDate: utcMidnightFromToday(-1),
      serialOffset: 1,
      items: [
        { serviceName: 'Blouse', qty: 2 },
        { serviceName: 'Lining Blouse', qty: 1 },
      ],
    },
    {
      customerMobile: '9876501004',
      status: 'In Progress',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 3), 12),
      deliveryDate: utcMidnightFromToday(1),
      serialOffset: 1,
      items: [{ serviceName: 'Chudidar Set', qty: 2 }],
    },
    {
      customerMobile: '9876501005',
      status: 'In Progress',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 2), 15),
      deliveryDate: utcMidnightFromToday(4),
      serialOffset: 1,
      items: [
        { serviceName: 'Shirt', qty: 3 },
        { serviceName: 'Pant', qty: 2 },
      ],
    },
    {
      customerMobile: '9876501008',
      status: 'In Progress',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 2), 17),
      deliveryDate: utcMidnightFromToday(5),
      serialOffset: 2,
      items: [
        { serviceName: 'Lining Blouse', qty: 2 },
        { serviceName: 'Blouse', qty: 1 },
      ],
    },
    {
      customerMobile: '9876501009',
      status: 'In Progress',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 1), 11),
      deliveryDate: utcMidnightFromToday(6),
      serialOffset: 2,
      items: [
        { serviceName: 'Pant', qty: 2 },
        { serviceName: 'Alteration', qty: 2 },
      ],
    },

    // Ready for Delivery Orders (3: overdue, due today, due in 2 days)
    {
      customerMobile: '9876501007',
      status: 'Ready',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 6), 10),
      deliveryDate: utcMidnightFromToday(-1),
      serialOffset: 1,
      items: [
        { serviceName: 'Shirt', qty: 2 },
        { serviceName: 'Pant', qty: 2 },
      ],
    },
    {
      customerMobile: '9876501010',
      status: 'Ready',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 5), 13),
      deliveryDate: utcMidnightFromToday(0),
      serialOffset: 1,
      items: [
        { serviceName: 'Chudidar Set', qty: 1 },
        { serviceName: 'Blouse', qty: 2 },
      ],
    },
    {
      customerMobile: '9876501001',
      status: 'Ready',
      createdAt: dayInCurrentMonth(Math.max(1, now.getDate() - 5), 17),
      deliveryDate: utcMidnightFromToday(2),
      serialOffset: 2,
      items: [{ serviceName: 'Lining Blouse', qty: 2 }],
    },

    // Delivered Orders in Current Month (4)
    {
      customerMobile: '9876501002',
      status: 'Delivered',
      createdAt: dayInCurrentMonth(2, 10),
      deliveryDate: new Date(Date.UTC(currentYear, currentMonthIdx, 5)),
      serialOffset: 1,
      items: [
        { serviceName: 'Blouse', qty: 3 },
        { serviceName: 'Alteration', qty: 2 },
      ],
    },
    {
      customerMobile: '9876501003',
      status: 'Delivered',
      createdAt: dayInCurrentMonth(5, 12),
      deliveryDate: new Date(Date.UTC(currentYear, currentMonthIdx, 8)),
      serialOffset: 1,
      items: [
        { serviceName: 'Shirt', qty: 2 },
        { serviceName: 'Pant', qty: 2 },
      ],
    },
    {
      customerMobile: '9876501004',
      status: 'Delivered',
      createdAt: dayInCurrentMonth(10, 15),
      deliveryDate: new Date(Date.UTC(currentYear, currentMonthIdx, 14)),
      serialOffset: 1,
      items: [{ serviceName: 'Chudidar Set', qty: 2 }],
    },
    {
      customerMobile: '9876501006',
      status: 'Delivered',
      createdAt: dayInCurrentMonth(15, 11),
      deliveryDate: new Date(Date.UTC(currentYear, currentMonthIdx, 19)),
      serialOffset: 1,
      items: [
        { serviceName: 'Lining Blouse', qty: 2 },
        { serviceName: 'Blouse', qty: 1 },
      ],
    },
  ];

  // Add Delivered orders across earlier months of the current year for Yearly charts
  const earlierMonths = [0, 2, 4, 6, 8, 9].filter((m) => m < currentMonthIdx);
  earlierMonths.forEach((mIdx, i) => {
    const cust = DUMMY_CUSTOMERS[(i + 2) % DUMMY_CUSTOMERS.length];
    const createdAt = new Date(currentYear, mIdx, 12 + (i % 10), 11, 30, 0, 0);
    const deliveryDate = new Date(Date.UTC(currentYear, mIdx, 16 + (i % 10)));
    specs.push({
      customerMobile: cust.mobile,
      status: 'Delivered',
      createdAt,
      deliveryDate,
      serialOffset: 1,
      items: [
        { serviceName: i % 2 === 0 ? 'Chudidar Set' : 'Shirt', qty: 2 },
        { serviceName: i % 2 === 0 ? 'Lining Blouse' : 'Pant', qty: 1 + (i % 2) },
      ],
    });
  });

  let createdCount = 0;
  const serialCounter = new Map<string, number>();

  for (const spec of specs) {
    const customer = customerMap.get(spec.customerMobile);
    if (!customer) continue;

    const resolvedItems = [];
    let totalInr = 0;
    for (const item of spec.items) {
      const svc = serviceMap.get(item.serviceName);
      if (!svc) continue;
      const unitPrice = item.priceInr ?? svc.priceInr;
      totalInr += item.qty * unitPrice;
      resolvedItems.push({
        serviceId: svc._id,
        serviceName: svc.name,
        qty: item.qty,
        priceInr: unitPrice,
      });
    }

    if (resolvedItems.length === 0) continue;

    const dateKey = formatDateKey(spec.createdAt);
    const nextSerial = (serialCounter.get(dateKey) ?? 0) + 1;
    serialCounter.set(dateKey, nextSerial);
    const orderNumber = `${dateKey}-${String(nextSerial).padStart(3, '0')}`;

    const result = await Order.updateOne(
      { orderNumber },
      {
        $setOnInsert: {
          orderNumber,
          customerId: customer._id,
          customerName: customer.name,
          customerMobile: customer.mobile,
          items: resolvedItems,
          totalInr,
          deliveryDate: spec.deliveryDate,
          status: spec.status,
          createdAt: spec.createdAt,
        },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      createdCount += 1;
    }
  }

  console.log(`Seeded ${createdCount} new dummy orders (${specs.length} total dummy order records ensured).`);

  await mongoose.disconnect();
  console.log('Seed completed.');
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
