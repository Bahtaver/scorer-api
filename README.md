# Backend API

Modüler TypeScript Node.js API with Swagger dokümantasyonu.

## 🚀 Özellikler

- **TypeScript** - Tip güvenliği ve modern JavaScript özellikleri
- **Express.js** - Hızlı ve minimal web framework
- **Swagger** - Otomatik API dokümantasyonu
- **Modüler Yapı** - Genişletilebilir ve sürdürülebilir kod organizasyonu
- **Güvenlik** - Helmet, CORS, Rate Limiting
- **Hata Yönetimi** - Merkezi hata yakalama ve işleme
- **Logging** - Morgan ile HTTP request logging
- **Compression** - Response sıkıştırma

## 📁 Proje Yapısı

```
src/
├── config/          # Konfigürasyon dosyaları
├── controllers/     # Route controller'ları
├── middleware/      # Express middleware'leri
├── routes/          # API route tanımları
├── services/        # İş mantığı katmanı
├── types/           # TypeScript tip tanımları
├── utils/           # Yardımcı fonksiyonlar
├── app.ts           # Ana uygulama konfigürasyonu
└── index.ts         # Uygulama giriş noktası
```

## 🛠️ Kurulum

### Gereksinimler

- Node.js (v16 veya üzeri)
- npm veya yarn

### Adımlar

1. **Bağımlılıkları yükle:**
   ```bash
   npm install
   ```

2. **Environment dosyasını oluştur:**
   ```bash
   cp env.example .env
   ```

3. **Geliştirme modunda çalıştır:**
   ```bash
   npm run dev
   ```

4. **Production build:**
   ```bash
   npm run build
   npm start
   ```

## 📚 API Dokümantasyonu

Swagger dokümantasyonuna erişmek için:
```
http://localhost:3000/api-docs
```

## 🔧 Script'ler

- `npm run dev` - Geliştirme modunda çalıştır (hot reload)
- `npm run build` - TypeScript'i JavaScript'e derle
- `npm start` - Production modunda çalıştır
- `npm test` - Test'leri çalıştır
- `npm run lint` - ESLint ile kod kontrolü
- `npm run lint:fix` - ESLint hatalarını otomatik düzelt

## 🌍 Environment Değişkenleri

| Değişken | Açıklama | Varsayılan |
|----------|----------|------------|
| `NODE_ENV` | Çalışma ortamı | `development` |
| `PORT` | Server port | `3000` |
| `HOST` | Server host | `localhost` |
| `CORS_ORIGIN` | CORS origin | `http://localhost:3000` |

## 📝 Modüler Yapı Açıklaması

### 1. **Config Katmanı**
- Environment değişkenleri yönetimi
- Swagger konfigürasyonu
- Uygulama ayarları

### 2. **Types Katmanı**
- Interface tanımları
- API response tipleri
- Service ve Controller base tipleri

### 3. **Utils Katmanı**
- Response helper fonksiyonları
- Ortak utility fonksiyonlar

### 4. **Middleware Katmanı**
- Hata yakalama
- Authentication (gelecekte)
- Validation (gelecekte)

### 5. **Routes Katmanı**
- API endpoint tanımları
- Route gruplandırma

### 6. **Controllers Katmanı**
- HTTP request/response işleme
- Business logic çağrıları

### 7. **Services Katmanı**
- İş mantığı
- Veritabanı işlemleri (gelecekte)

## 🔒 Güvenlik Özellikleri

- **Helmet** - Güvenlik header'ları
- **CORS** - Cross-origin resource sharing
- **Rate Limiting** - API rate limiting
- **Input Validation** - Giriş verisi doğrulama (gelecekte)

## 🚀 Gelecek Özellikler

- [ ] Veritabanı entegrasyonu (MongoDB/PostgreSQL)
- [ ] JWT Authentication
- [ ] Input validation (Joi/Zod)
- [ ] Unit ve Integration testler
- [ ] Docker containerization
- [ ] CI/CD pipeline
- [ ] API versioning
- [ ] Caching (Redis)
- [ ] File upload
- [ ] Email service

## 🤝 Katkıda Bulunma

1. Fork yapın
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Commit yapın (`git commit -m 'Add amazing feature'`)
4. Push yapın (`git push origin feature/amazing-feature`)
5. Pull Request oluşturun

## 📄 Lisans

Bu proje MIT lisansı altında lisanslanmıştır.

## 📞 İletişim

Sorularınız için issue açabilir veya email gönderebilirsiniz.
