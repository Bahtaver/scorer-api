import dotenv from 'dotenv';
import path from 'path';

// Environment dosyasını yükle
dotenv.config({ path: path.join(process.cwd(), '.env') });

export const config = {
  // Server Configuration
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || 'localhost',
    env: process.env.NODE_ENV || 'development',
  },

  // MongoDB Configuration
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/scorrer_db',
    name: process.env.MONGODB_DB_NAME || 'scorrer_db',
    options: {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    },
  },

  // JWT Configuration (gelecekte kullanılacak)
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },

  // Swagger Configuration
  swagger: {
    title: 'Backend API',
    version: '1.0.0',
    description: 'Modüler TypeScript Node.js API with Swagger',
    contact: {
      name: 'API Support',
      email: 'support@example.com',
    },
  },
};

export default config;
