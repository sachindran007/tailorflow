import { FastifyReply } from 'fastify';
import { ZodSchema } from 'zod';

/**
 * Validate data against a Zod schema and reply with 400 on failure.
 */
export function validateInput<T>(
  schema: ZodSchema<T>,
  data: unknown,
  reply: FastifyReply
): T | null {
  const result = schema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const message = firstIssue?.message || 'Invalid request input';
    reply.code(400).send({ error: message });
    return null;
  }
  return result.data;
}

/**
 * Escape special regex characters for safe MongoDB regex queries.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
