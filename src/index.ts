import { App } from './app';

// Uygulamayı başlat
const app = new App();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM sinyali alındı, uygulama kapatılıyor...');
  await app.app.locals.database?.disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT sinyali alındı, uygulama kapatılıyor...');
  await app.app.locals.database?.disconnect();
  process.exit(0);
});

// Uncaught exception handler
process.on('uncaughtException', async (error: Error) => {
  console.error('Yakalanmamış hata:', error);
  await app.app.locals.database?.disconnect();
  process.exit(1);
});

// Unhandled rejection handler
process.on('unhandledRejection', async (reason: any, promise: Promise<any>) => {
  console.error('İşlenmeyen promise rejection:', reason);
  await app.app.locals.database?.disconnect();
  process.exit(1);
});

// Uygulamayı başlat
app.initialize().catch((error) => {
  console.error('❌ Uygulama başlatılamadı:', error);
  process.exit(1);
});
