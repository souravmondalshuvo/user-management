import { randomUUID } from 'node:crypto';
import { DataTypes, Sequelize } from 'sequelize';

export const sequelize = new Sequelize(process.env.DATABASE_URL, { logging: false });

export const normalizeEmail = (email) => String(email).trim().toLowerCase();

export const User = sequelize.define('User', {
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Enter your name.' },
      len: { args: [0, 100], msg: 'The name can be at most 100 characters.' },
    },
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    set(value) {
      this.setDataValue('email', normalizeEmail(value));
    },
    validate: { isEmail: { msg: 'Enter a valid e-mail address.' } },
  },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  verifyToken: { type: DataTypes.STRING, allowNull: false, defaultValue: () => randomUUID() },
  isVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  isBlocked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  lastLoginAt: DataTypes.DATE,
  status: {
    type: DataTypes.VIRTUAL,
    get() {
      if (this.isBlocked) return 'Blocked';
      return this.isVerified ? 'Active' : 'Unverified';
    },
  },
}, {
  tableName: 'users',
  underscored: true,
  indexes: [{ name: 'users_email_unique', unique: true, fields: ['email'] }],
});
