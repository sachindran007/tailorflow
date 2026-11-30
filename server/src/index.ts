import 'dotenv/config';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { connectDB } from './config/db';
import { authRoutes } from './routes/auth';
import { customerRoutes } from './routes/customers';
import { orderRoutes } from './routes/orders';
import { serviceRoutes } from './routes/services';
import './types';

async function startServer(): Promise<void> {
  const fastify = Fastify({ logger: true });

  await fastify.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET || 'tailorflow-secret-key-change-me',
  });

  // Protect all /api/* routes except /api/auth/login and /api/health
  fastify.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0];
    if (!path.startsWith('/api/') || path === '/api/auth/login' || path === '/api/health') {
      return;
    }
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'Unauthorized. Please log in.' });
    }
  });

  fastify.get('/api/health', async () => ({ status: 'ok' }));

  await fastify.register(authRoutes);
  await fastify.register(customerRoutes);
  await fastify.register(serviceRoutes);
  await fastify.register(orderRoutes);

  await connectDB();

  const port = Number(process.env.PORT) || 4000;
  await fastify.listen({ port, host: '0.0.0.0' });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
