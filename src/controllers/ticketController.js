const { Ticket, TICKET_STATES, VALID_TRANSITIONS } = require('../models/Ticket');
const { User, Project } = require('../models');
const { getProjectIfMember } = require('./projectController');

/**
 * POST /api/projects/:projectId/tickets
 * Crea un ticket dentro de un proyecto.
 */
const createTicket = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const { title, description, assignedUserId } = req.body;

    // Si se especifica un responsable, debe ser miembro del proyecto
    if (assignedUserId) {
      const isMember = project.members.some((m) => m.id === assignedUserId);
      if (!isMember) {
        return res.status(400).json({ error: 'El responsable debe ser un miembro del proyecto.' });
      }
    }

    const ticket = await Ticket.create({
      title,
      description,
      status: TICKET_STATES.PENDING,
      projectId,
      assignedUserId: assignedUserId || null,
    });

    const ticketWithUser = await Ticket.findByPk(ticket.id, {
      include: [{ model: User, as: 'assignedUser', attributes: ['id', 'name', 'email'] }],
    });

    return res.status(201).json({ message: 'Ticket creado.', ticket: ticketWithUser });
  } catch (error) {
    console.error('Error en createTicket:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * GET /api/projects/:projectId/tickets
 * Lista todos los tickets de un proyecto, opcionalmente filtrados por estado.
 */
const getTickets = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const where = { projectId };
    if (req.query.status) {
      const status = parseInt(req.query.status);
      if ([1, 2, 3].includes(status)) where.status = status;
    }

    const tickets = await Ticket.findAll({
      where,
      include: [{ model: User, as: 'assignedUser', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
    });

    return res.json({ tickets });
  } catch (error) {
    console.error('Error en getTickets:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * GET /api/projects/:projectId/tickets/:id
 * Detalle de un ticket.
 */
const getTicketById = async (req, res) => {
  try {
    const { projectId, id } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const ticket = await Ticket.findOne({
      where: { id, projectId },
      include: [{ model: User, as: 'assignedUser', attributes: ['id', 'name', 'email'] }],
    });

    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });

    return res.json({ ticket });
  } catch (error) {
    console.error('Error en getTicketById:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * PUT /api/projects/:projectId/tickets/:id
 * Edita título, descripción o responsable de un ticket.
 */
const updateTicket = async (req, res) => {
  try {
    const { projectId, id } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const ticket = await Ticket.findOne({ where: { id, projectId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });

    const { title, description, assignedUserId } = req.body;

    // Valida que el nuevo responsable sea miembro del proyecto
    if (assignedUserId !== undefined && assignedUserId !== null) {
      const isMember = project.members.some((m) => m.id === assignedUserId);
      if (!isMember) {
        return res.status(400).json({ error: 'El responsable debe ser un miembro del proyecto.' });
      }
    }

    await ticket.update({
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(assignedUserId !== undefined && { assignedUserId }),
    });

    const updatedTicket = await Ticket.findByPk(ticket.id, {
      include: [{ model: User, as: 'assignedUser', attributes: ['id', 'name', 'email'] }],
    });

    return res.json({ message: 'Ticket actualizado.', ticket: updatedTicket });
  } catch (error) {
    console.error('Error en updateTicket:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * DELETE /api/projects/:projectId/tickets/:id
 * Elimina un ticket del proyecto.
 */
const deleteTicket = async (req, res) => {
  try {
    const { projectId, id } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const ticket = await Ticket.findOne({ where: { id, projectId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });

    await ticket.destroy();
    return res.json({ message: 'Ticket eliminado.' });
  } catch (error) {
    console.error('Error en deleteTicket:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * PATCH /api/projects/:projectId/tickets/:id/status
 * Cambia el estado de un ticket aplicando las reglas de negocio.
 *
 * Reglas:
 * - Solo transiciones adyacentes: 1↔2 y 2↔3
 * - No se puede pasar a "En Progreso" (2) sin responsable asignado
 */
const changeStatus = async (req, res) => {
  try {
    const { projectId, id } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const ticket = await Ticket.findOne({ where: { id, projectId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });

    const newStatus = req.body.status;
    const currentStatus = ticket.status;

    // ── Regla 1: La transición debe ser válida ──────────────────────────────
    const allowedNext = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes(newStatus)) {
      const statusLabels = { 1: 'Pendiente', 2: 'En Progreso', 3: 'Completado' };
      return res.status(400).json({
        error: `Transición inválida: no se puede pasar de "${statusLabels[currentStatus]}" a "${statusLabels[newStatus]}".`,
      });
    }

    // ── Regla 2: Para pasar a "En Progreso" necesita responsable ────────────
    if (newStatus === TICKET_STATES.IN_PROGRESS && !ticket.assignedUserId) {
      return res.status(400).json({
        error: 'No se puede iniciar un ticket sin responsable asignado.',
      });
    }

    await ticket.update({ status: newStatus });

    const statusLabels = { 1: 'Pendiente', 2: 'En Progreso', 3: 'Completado' };
    return res.json({
      message: `Estado cambiado a "${statusLabels[newStatus]}".`,
      ticket: { ...ticket.toJSON(), status: newStatus },
    });
  } catch (error) {
    console.error('Error en changeStatus:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * PATCH /api/projects/:projectId/tickets/:id/assign
 * Asigna un responsable a un ticket.
 */
const assignUser = async (req, res) => {
  try {
    const { projectId, id } = req.params;
    const project = await getProjectIfMember(projectId, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const ticket = await Ticket.findOne({ where: { id, projectId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });

    const { userId } = req.body;
    const isMember = project.members.some((m) => m.id === userId);
    if (!isMember) {
      return res.status(400).json({ error: 'El responsable debe ser un miembro del proyecto.' });
    }

    await ticket.update({ assignedUserId: userId });

    const updatedTicket = await Ticket.findByPk(ticket.id, {
      include: [{ model: User, as: 'assignedUser', attributes: ['id', 'name', 'email'] }],
    });

    return res.json({ message: 'Responsable asignado.', ticket: updatedTicket });
  } catch (error) {
    console.error('Error en assignUser:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

module.exports = { createTicket, getTickets, getTicketById, updateTicket, deleteTicket, changeStatus, assignUser };
