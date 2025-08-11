import mongoose from 'mongoose';
import { config } from './index';

export class Database {
  private static instance: Database;
  private isConnected: boolean = false;

  private constructor() {}

  /**
   * Singleton pattern ile Database instance'ı al
   */
  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  /**
   * MongoDB'ye bağlan
   */
  public async connect(): Promise<void> {
    try {
      if (this.isConnected) {
        console.log('✅ MongoDB zaten bağlı');
        return;
      }

      console.log('🔄 MongoDB Atlas\'a bağlanılıyor...');
      
      await mongoose.connect(config.database.uri, config.database.options);

      this.isConnected = true;
      console.log('✅ MongoDB Atlas\'a başarıyla bağlanıldı');
      console.log(`📊 Database: ${config.database.name}`);

      // Bağlantı event'lerini dinle
      this.setupEventListeners();

    } catch (error) {
      console.error('❌ MongoDB bağlantı hatası:', error);
      throw error;
    }
  }

  /**
   * MongoDB bağlantısını kapat
   */
  public async disconnect(): Promise<void> {
    try {
      if (!this.isConnected) {
        console.log('ℹ️ MongoDB zaten bağlı değil');
        return;
      }

      await mongoose.disconnect();
      this.isConnected = false;
      console.log('✅ MongoDB bağlantısı kapatıldı');

    } catch (error) {
      console.error('❌ MongoDB bağlantısı kapatma hatası:', error);
      throw error;
    }
  }

  /**
   * Bağlantı durumunu kontrol et
   */
  public isConnectedToDatabase(): boolean {
    return this.isConnected && mongoose.connection.readyState === 1;
  }

  /**
   * Bağlantı event listener'larını ayarla
   */
  private setupEventListeners(): void {
    mongoose.connection.on('connected', () => {
      console.log('🔗 Mongoose bağlandı');
    });

    mongoose.connection.on('error', (error) => {
      console.error('❌ Mongoose bağlantı hatası:', error);
      this.isConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      console.log('🔌 Mongoose bağlantısı kesildi');
      this.isConnected = false;
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('🔄 Uygulama kapatılıyor, MongoDB bağlantısı kapatılıyor...');
      await this.disconnect();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      console.log('🔄 Uygulama kapatılıyor, MongoDB bağlantısı kapatılıyor...');
      await this.disconnect();
      process.exit(0);
    });
  }

  /**
   * Database health check
   */
  public async healthCheck(): Promise<{ status: string; database: string; timestamp: string }> {
    try {
      if (!this.isConnectedToDatabase()) {
        return {
          status: 'disconnected',
          database: config.database.name,
          timestamp: new Date().toISOString(),
        };
      }

      // Ping database
      if (mongoose.connection.db) {
        await mongoose.connection.db.admin().ping();
      }

      return {
        status: 'connected',
        database: config.database.name,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      return {
        status: 'error',
        database: config.database.name,
        timestamp: new Date().toISOString(),
      };
    }
  }
}

export default Database.getInstance();
