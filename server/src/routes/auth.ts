import { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { validateInput } from '../utils/validate';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export async function authRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.post('/api/auth/login', async (request, reply) => {
    const body = validateInput(loginSchema, request.body, reply);
    if (!body) return;

    const user = await User.findOne({ username: body.username });
    if (!user) {
      return reply.code(401).send({ error: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(body.password, user.passwordHash);
    if (!isMatch) {
      return reply.code(401).send({ error: 'Invalid username or password' });
    }

    const token = fastify.jwt.sign(
      { sub: user._id.toString(), username: user.username },
      { expiresIn: '7d' }
    );

    return reply.send({
      token,
      user: {
        id: user._id.toString(),
        username: user.username,
      },
    });
  });

  fastify.get('/api/auth/me', async (request, reply) => {
    return reply.send({
      user: {
        id: request.user.sub,
        username: request.user.username,
      },
    });
  });
}
