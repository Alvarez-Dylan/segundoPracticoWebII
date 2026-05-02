const express = require('express');
const router = express.Router({ mergeParams: true }); // hereda :projectId del padre
const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  changeStatus,
  assignUser,
} = require('../controllers/ticketController');
const authMiddleware = require('../middleware/auth');
const { validate, ticketSchema, ticketUpdateSchema, statusSchema, addMemberSchema } = require('../middleware/validate');

// Todas las rutas de tickets requieren autenticación
router.use(authMiddleware);

// POST   /api/projects/:projectId/tickets         — crear ticket
router.post('/', validate(ticketSchema), createTicket);

// GET    /api/projects/:projectId/tickets         — listar tickets (con ?status=1|2|3)
router.get('/', getTickets);

// GET    /api/projects/:projectId/tickets/:id     — detalle de ticket
router.get('/:id', getTicketById);

// PUT    /api/projects/:projectId/tickets/:id     — editar ticket
router.put('/:id', validate(ticketUpdateSchema), updateTicket);

// DELETE /api/projects/:projectId/tickets/:id     — eliminar ticket
router.delete('/:id', deleteTicket);

// PATCH  /api/projects/:projectId/tickets/:id/status  — cambiar estado
router.patch('/:id/status', validate(statusSchema), changeStatus);

// PATCH  /api/projects/:projectId/tickets/:id/assign  — asignar responsable
router.patch('/:id/assign', validate(addMemberSchema), assignUser);

module.exports = router;
