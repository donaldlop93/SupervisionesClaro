import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../errors';
import type { AdminUsuariosService } from './service';

const rolSchema = z.enum(['admin', 'gerente', 'jefe_operativo', 'supervisor']);
const uuidSchema = z.string().uuid('Identificador inválido');

const crearSchema = z.object({
  nombre_completo: z.string({ error: 'nombre_completo es obligatorio' }),
  email: z.string({ error: 'email es obligatorio' }),
  password_temporal: z.string({ error: 'password_temporal es obligatorio' }),
  rol: rolSchema,
  sucursal_ids: z.array(uuidSchema).default([]),
});

const actualizarSchema = z
  .object({
    nombre_completo: z.string().optional(),
    rol: rolSchema.optional(),
    sucursal_ids: z.array(uuidSchema).optional(),
    activo: z.boolean().optional(),
    password_temporal: z.string().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    error: 'Debe enviar al menos un campo para actualizar',
  });

function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const mensaje = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    throw new AppError(422, mensaje);
  }
  return parsed.data;
}

export function registerAdminUsuarioRoutes(app: FastifyInstance, service: AdminUsuariosService) {
  app.post('/api/admin/usuarios', async (request, reply) => {
    await service.requireAdmin(request.headers.authorization);
    const body = parseOrThrow(crearSchema, request.body);
    const resultado = await service.crear({
      nombreCompleto: body.nombre_completo,
      email: body.email,
      password: body.password_temporal,
      rol: body.rol,
      sucursalIds: body.sucursal_ids,
    });
    return reply.code(201).send(resultado);
  });

  app.patch<{ Params: { id: string } }>('/api/admin/usuarios/:id', async (request, reply) => {
    await service.requireAdmin(request.headers.authorization);
    const id = parseOrThrow(uuidSchema, request.params.id);
    const body = parseOrThrow(actualizarSchema, request.body);
    const resultado = await service.actualizar(id, {
      nombreCompleto: body.nombre_completo,
      rol: body.rol,
      sucursalIds: body.sucursal_ids,
      activo: body.activo,
      password: body.password_temporal,
    });
    return reply.code(200).send(resultado);
  });
}
