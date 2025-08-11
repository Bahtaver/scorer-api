import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';

import { config } from './config';
import { swaggerSpec } from './config/swagger';
import { ErrorHandler } from './middleware/errorHandler';
import database from './config/database';

// Route imports
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import tffRoutes from './routes/tffRoutes';
import predictionRoutes from './routes/predictionRoutes';
import adminSettingsRoutes from './routes/adminSettingsRoutes';
import testRoutes from './routes/testRoutes';

export class App {
  public app: Application;

  constructor() {
    this.app = express();
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  /**
   * Uygulamayı başlat
   */
  public async initialize(): Promise<void> {
    try {
      // MongoDB'ye bağlan
      await database.connect();
      
      // Server'ı dinlemeye başlat
      this.listen();
    } catch (error) {
      console.error('❌ Uygulama başlatılamadı:', error);
      process.exit(1);
    }
  }

  /**
   * Middleware'leri başlat
   */
  private initializeMiddlewares(): void {
    // Güvenlik middleware'i
    this.app.use(helmet());

    // CORS
    this.app.use(cors({
      origin: config.cors.origin,
      credentials: true,
    }));

    // Body parser
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Compression
    this.app.use(compression());

    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.maxRequests,
      message: {
        success: false,
        message: 'Çok fazla istek gönderildi, lütfen daha sonra tekrar deneyin.',
        error: 'RATE_LIMIT_EXCEEDED',
        timestamp: new Date().toISOString(),
      },
    });
    this.app.use('/api/', limiter);

    // Logging
    if (config.server.env === 'development') {
      this.app.use(morgan('dev'));
    }
  }

  /**
   * Route'ları başlat
   */
  private initializeRoutes(): void {
    // Health check
    this.app.get('/health', async (req: Request, res: Response) => {
      try {
        const dbHealth = await database.healthCheck();
        
        res.status(200).json({
          success: true,
          message: 'API çalışıyor',
          timestamp: new Date().toISOString(),
          environment: config.server.env,
          database: dbHealth,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Health check hatası',
          timestamp: new Date().toISOString(),
          environment: config.server.env,
          error: 'HEALTH_CHECK_ERROR',
        });
      }
    });

    // Swagger dokümantasyonu
    this.app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

    // API v1 route'ları
    this.app.use('/api/v1/auth', authRoutes);
    this.app.use('/api/v1/users', userRoutes);
    this.app.use('/api/v1/tff', tffRoutes);
    this.app.use('/api/v1/predictions', predictionRoutes);
    this.app.use('/api/v1/admin/settings', adminSettingsRoutes);
    this.app.use('/api/v1/test', testRoutes);

    // API v1 base endpoint
    this.app.get('/api/v1', (req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message: 'API v1 endpoint\'i',
        timestamp: new Date().toISOString(),
        endpoints: {
          auth: '/api/v1/auth',
          users: '/api/v1/users',
          tff: '/api/v1/tff',
          predictions: '/api/v1/predictions',
          adminSettings: '/api/v1/admin/settings',
          test: '/api/v1/test',
        },
      });
    });

    // 404 handler
    this.app.use('*', ErrorHandler.notFound);
  }

  /**
   * Hata yakalama middleware'ini başlat
   */
  private initializeErrorHandling(): void {
    this.app.use(ErrorHandler.handle);
  }

  /**
   * Server'ı dinlemeye başlat
   */
  public listen(): void {
    this.app.listen(config.server.port, () => {
      console.log(`🚀 Server ${config.server.host}:${config.server.port} adresinde çalışıyor`);
      console.log(`📚 Swagger dokümantasyonu: http://${config.server.host}:${config.server.port}/api-docs`);
      console.log(`🌍 Environment: ${config.server.env}`);
      console.log(`🗄️ MongoDB: ${config.database.name}`);
    });
  }
}
