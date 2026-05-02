const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Estados del ticket según la consigna
const TICKET_STATES = {
  PENDING: 1,
  IN_PROGRESS: 2,
  COMPLETED: 3,
};

// Transiciones válidas de estado (bidireccional pero solo entre adyacentes)
const VALID_TRANSITIONS = {
  1: [2],      // Pendiente → En Progreso
  2: [1, 3],   // En Progreso → Pendiente o Completado
  3: [2],      // Completado → En Progreso
};

const Ticket = sequelize.define('Ticket', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: TICKET_STATES.PENDING,
    validate: {
      isIn: [[1, 2, 3]],
    },
  },
  projectId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  assignedUserId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
}, {
  tableName: 'tickets',
  timestamps: true,
});

module.exports = { Ticket, TICKET_STATES, VALID_TRANSITIONS };
