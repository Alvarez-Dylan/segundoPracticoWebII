const { z } = require('zod');

/**
 * Factory que recibe un schema de Zod y devuelve un middleware de validación.
 * Uso: router.post('/ruta', validate(miSchema), miController)
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const errors = result.error.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return res.status(400).json({ error: 'Datos inválidos', details: errors });
  }

  // Reemplaza req.body con los datos ya parseados y tipados por Zod
  req.body = result.data;
  next();
};

// ─── Schemas de validación ────────────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

const projectSchema = z.object({
  name: z.string().min(1, 'El nombre del proyecto es requerido'),
  description: z.string().optional(),
});

const ticketSchema = z.object({
  title: z.string().min(1, 'El título del ticket es requerido'),
  description: z.string().optional(),
  assignedUserId: z.number().int().positive().optional().nullable(),
});

const ticketUpdateSchema = z.object({
  title: z.string().min(1, 'El título del ticket es requerido').optional(),
  description: z.string().optional(),
  assignedUserId: z.number().int().positive().optional().nullable(),
});

const statusSchema = z.object({
  status: z.number().int().min(1).max(3, 'Estado debe ser 1, 2 o 3'),
});

const addMemberSchema = z.object({
  userId: z.number().int().positive('ID de usuario inválido'),
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  projectSchema,
  ticketSchema,
  ticketUpdateSchema,
  statusSchema,
  addMemberSchema,
};
