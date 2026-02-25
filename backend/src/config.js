import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const config = Object.freeze({
  port: Number(process.env.PORT) || 3001,
  jwtSecret: process.env.JWT_SECRET || 'ecommerce_admin_secret_key_2024',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  db: {
    path: path.join(__dirname, '..', 'data.db'),
  },

  upload: {
    dir: path.join(__dirname, '..', 'uploads'),
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: /jpeg|jpg|png|gif|webp/,
    maxFiles: 9,
  },

  rateLimit: {
    auth: { windowMs: 60_000, max: 10 },
    api:  { windowMs: 60_000, max: 100 },
  },

  pagination: {
    defaultPage: 1,
    defaultPageSize: 10,
    maxPageSize: 100,
  },

  roles: ['admin', 'editor', 'user'],
  orderStatuses: ['pending', 'paid', 'shipped', 'delivered', 'cancelled'],
});

export default config;
