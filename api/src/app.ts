import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from './errors';
import { registerAdminUsuarioRoutes } from './usuarios/routes';
import type { AdminUsuariosService } from './usuarios/service';

export interface AppDeps {
  adminService?: AdminUsuariosService;
  corsOrigin?: string;
}

export function buildApp(deps: AppDeps = {}): FastifyInstance {
  const app = Fastify({ logger: false });

  app.register(cors, {
    origin: deps.corsOrigin ?? 'http://localhost:5173',
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  });

  app.get('/api/health', async () => ({ status: 'ok' }));

  if (deps.adminService) {
    registerAdminUsuarioRoutes(app, deps.adminService);
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: error.message });
    }
    if (error instanceof ZodError) {
      return reply.code(422).send({ error: error.issues[0]?.message ?? 'Datos inválidos' });
    }
    app.log.error(error);
    return reply.code(500).send({ error: 'Error interno del servidor' });
  });

  return app;
}
