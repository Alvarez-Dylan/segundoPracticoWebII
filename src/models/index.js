const sequelize = require('../config/database');
const User = require('./User');
const Project = require('./Project');
const { Ticket } = require('./Ticket');

// ─── Relación N:M entre User y Project ───────────────────────────────────────
// Tabla intermedia: UserProjects
User.belongsToMany(Project, {
  through: 'UserProjects',
  foreignKey: 'userId',
  as: 'projects',
});
Project.belongsToMany(User, {
  through: 'UserProjects',
  foreignKey: 'projectId',
  as: 'members',
});

// ─── Relación 1:N entre Project y Ticket ─────────────────────────────────────
Project.hasMany(Ticket, { foreignKey: 'projectId', as: 'tickets', onDelete: 'CASCADE' });
Ticket.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// ─── Relación 1:N entre User y Ticket (responsable) ──────────────────────────
User.hasMany(Ticket, { foreignKey: 'assignedUserId', as: 'assignedTickets' });
Ticket.belongsTo(User, { foreignKey: 'assignedUserId', as: 'assignedUser' });

// ─── Relación dueño de proyecto ──────────────────────────────────────────────
User.hasMany(Project, { foreignKey: 'ownerId', as: 'ownedProjects' });
Project.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

// Sincroniza todos los modelos con la BD (crea las tablas si no existen)
const syncDatabase = async () => {
  await sequelize.sync({ alter: true });
  console.log('✅ Base de datos sincronizada');
};

module.exports = { sequelize, User, Project, Ticket, syncDatabase };
