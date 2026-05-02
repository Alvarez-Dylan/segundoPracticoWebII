const express = require('express');
const router = express.Router();
const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  addMember,
  getMembers,
} = require('../controllers/projectController');
const authMiddleware = require('../middleware/auth');
const { validate, projectSchema, addMemberSchema } = require('../middleware/validate');

// Todas las rutas de proyectos requieren autenticación
router.use(authMiddleware);

// POST   /api/projects         — crear proyecto
router.post('/', validate(projectSchema), createProject);

// GET    /api/projects         — listar proyectos del usuario
router.get('/', getProjects);

// GET    /api/projects/:id     — detalle de proyecto
router.get('/:id', getProjectById);

// PUT    /api/projects/:id     — editar proyecto
router.put('/:id', validate(projectSchema), updateProject);

// GET    /api/projects/:id/members    — listar miembros
router.get('/:id/members', getMembers);

// POST   /api/projects/:id/members   — agregar miembro
router.post('/:id/members', validate(addMemberSchema), addMember);

module.exports = router;
