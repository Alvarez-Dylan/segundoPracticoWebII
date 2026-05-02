const { Project, User, Ticket } = require('../models');

/**
 * POST /api/projects
 * Crea un nuevo proyecto. El usuario autenticado se convierte en dueño y miembro.
 */
const createProject = async (req, res) => {
  try {
    const { name, description } = req.body;
    const userId = req.user.id;

    const project = await Project.create({ name, description, ownerId: userId });

    // El creador se agrega automáticamente como miembro del proyecto
    await project.addMember(req.user);

    const projectWithMembers = await Project.findByPk(project.id, {
      include: [{ model: User, as: 'members', attributes: ['id', 'name', 'email'] }],
    });

    return res.status(201).json({ message: 'Proyecto creado.', project: projectWithMembers });
  } catch (error) {
    console.error('Error en createProject:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * GET /api/projects
 * Lista todos los proyectos a los que pertenece el usuario autenticado.
 */
const getProjects = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      include: [
        {
          model: Project,
          as: 'projects',
          include: [{ model: User, as: 'members', attributes: ['id', 'name', 'email'] }],
        },
      ],
    });

    return res.json({ projects: user.projects });
  } catch (error) {
    console.error('Error en getProjects:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * GET /api/projects/:id
 * Detalle de un proyecto (solo si el usuario es miembro).
 */
const getProjectById = async (req, res) => {
  try {
    const project = await getProjectIfMember(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    return res.json({ project });
  } catch (error) {
    console.error('Error en getProjectById:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * PUT /api/projects/:id
 * Edita un proyecto (solo si el usuario es miembro).
 */
const updateProject = async (req, res) => {
  try {
    const project = await getProjectIfMember(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const { name, description } = req.body;
    await project.update({ name, description });

    return res.json({ message: 'Proyecto actualizado.', project });
  } catch (error) {
    console.error('Error en updateProject:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * POST /api/projects/:id/members
 * Agrega un usuario al proyecto (solo si quien lo hace ya es miembro).
 */
const addMember = async (req, res) => {
  try {
    const project = await getProjectIfMember(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const { userId } = req.body;
    const userToAdd = await User.findByPk(userId, { attributes: ['id', 'name', 'email'] });
    if (!userToAdd) return res.status(404).json({ error: 'Usuario no encontrado.' });

    // Verifica que no sea ya miembro
    const isMember = await project.hasMember(userToAdd);
    if (isMember) return res.status(409).json({ error: 'El usuario ya es miembro del proyecto.' });

    await project.addMember(userToAdd);

    return res.json({ message: `${userToAdd.name} agregado al proyecto.` });
  } catch (error) {
    console.error('Error en addMember:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

/**
 * GET /api/projects/:id/members
 * Lista los miembros de un proyecto.
 */
const getMembers = async (req, res) => {
  try {
    const project = await getProjectIfMember(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado o sin acceso.' });

    const members = await project.getMembers({ attributes: ['id', 'name', 'email'] });
    return res.json({ members });
  } catch (error) {
    console.error('Error en getMembers:', error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

// ─── Helper ───────────────────────────────────────────────────────────────────
/**
 * Busca un proyecto y verifica que el usuario sea miembro.
 * Devuelve el proyecto con sus miembros o null si no tiene acceso.
 */
const getProjectIfMember = async (projectId, userId) => {
  const project = await Project.findByPk(projectId, {
    include: [{ model: User, as: 'members', attributes: ['id', 'name', 'email'] }],
  });
  if (!project) return null;

  const isMember = project.members.some((m) => m.id === userId);
  return isMember ? project : null;
};

module.exports = { createProject, getProjects, getProjectById, updateProject, addMember, getMembers, getProjectIfMember };
