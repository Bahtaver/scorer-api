import express from 'express';
import { UserPrediction } from '../models/UserPrediction';
import { SystemSettings } from '../models/SystemSettings';
import { Match } from '../models/Match';
import { authenticateToken, requireRole, requireUserOrAdmin } from '../middleware/authMiddleware';
import { ResponseUtil } from '../utils/response';

const router = express.Router();

/**
 * @swagger
 * /api/v1/predictions:
 *   post:
 *     summary: Yeni tahmin oluştur
 *     tags: [User Predictions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - matchId
 *               - homeScore
 *               - awayScore
 *             properties:
 *               matchId:
 *                 type: string
 *                 description: Maç ID'si
 *               homeScore:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 99
 *                 description: Ev sahibi takım skor tahmini
 *               awayScore:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 99
 *                 description: Deplasman takım skor tahmini
 *     responses:
 *       201:
 *         description: Tahmin başarıyla oluşturuldu
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       400:
 *         description: Geçersiz veri
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Tahmin yapılamaz (kural ihlali)
 *       500:
 *         description: Sunucu hatası
 */
router.post('/', authenticateToken, requireUserOrAdmin, async (req, res) => {
  try {
    const { matchId, homeScore, awayScore } = req.body;
    const userId = (req as any).user.userId;
    const userRole = (req as any).user.role;

    // Debug bilgisi
    console.log('Tahmin oluşturma isteği:', {
      matchId,
      homeScore,
      awayScore,
      userId,
      userRole
    });

    // Veri doğrulama
    if (!matchId || homeScore === undefined || awayScore === undefined) {
      return ResponseUtil.badRequest(res, 'Maç ID, ev sahibi skor ve deplasman skor gerekli');
    }

    if (homeScore < 0 || homeScore > 99 || awayScore < 0 || awayScore > 99) {
      return ResponseUtil.badRequest(res, 'Skor değerleri 0-99 arasında olmalıdır');
    }

    // Maçı kontrol et - önce tffId ile, sonra _id ile dene
    console.log(`Maç aranıyor... matchId: ${matchId}`);
    
    let match = await Match.findOne({ tffId: matchId, isDeleted: false });
    console.log(`tffId ile arama sonucu:`, match ? 'Bulundu' : 'Bulunamadı');
    
    // Eğer tffId ile bulunamazsa, _id ile dene (MongoDB ObjectId formatında olabilir)
    if (!match && matchId.match(/^[0-9a-fA-F]{24}$/)) {
      console.log(`MongoDB ObjectId formatında, _id ile aranıyor...`);
      match = await Match.findById(matchId);
      console.log(`_id ile arama sonucu:`, match ? 'Bulundu' : 'Bulunamadı');
    }
    
    if (!match || match.isDeleted) {
      // Daha detaylı hata mesajı
      const matchCount = await Match.countDocuments({ isDeleted: false });
      const fixtureCount = await Fixture.countDocuments({ isDeleted: false });
      
      console.log(`Maç bulunamadı. Veritabanında ${matchCount} maç ve ${fixtureCount} fikstür var.`);
      
      return ResponseUtil.notFound(res, `Maç bulunamadı. matchId: ${matchId}. Veritabanında ${matchCount} maç ve ${fixtureCount} fikstür bulunuyor. Lütfen geçerli bir maç ID'si kullanın.`);
    }
    
    console.log(`Maç bulundu:`, {
      _id: match._id,
      tffId: match.tffId,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      matchDate: match.matchDate,
      status: match.status
    });

    // Sistem ayarlarını al
    const systemSettings = await SystemSettings.getActiveSettings();
    if (!systemSettings) {
      return ResponseUtil.error(res, 'Sistem ayarları bulunamadı', 500);
    }

    // Admin değilse kuralları kontrol et
    if (userRole !== 'admin') {
      // Maç başladı mı kontrol et
      const now = new Date();
      const matchStartTime = new Date(match.matchDate);
      const matchTimeParts = match.matchTime.split(':');
      matchStartTime.setHours(parseInt(matchTimeParts[0]) || 0, parseInt(matchTimeParts[1]) || 0);

      if (now >= matchStartTime && !systemSettings.predictionTimeRules.allowPredictionsAfterMatchStart) {
        return ResponseUtil.forbidden(res, 'Maç başladıktan sonra tahmin yapılamaz');
      }
    }

    // Kullanıcının bu maç için zaten tahmini var mı kontrol et
    console.log(`Mevcut tahmin kontrol ediliyor... userId: ${userId}, matchId: ${match._id}`);
    const existingPrediction = await UserPrediction.canUserPredict(userId, match._id.toString());
    console.log(`Mevcut tahmin sonucu:`, existingPrediction ? 'Var' : 'Yok');
    
    if (existingPrediction) {
      return ResponseUtil.badRequest(res, 'Bu maç için zaten tahmin yapmışsınız');
    }

    // Tahmin sonucunu hesapla
    const predictedResult = homeScore > awayScore ? 'H' : homeScore < awayScore ? 'A' : 'D';

    // Yeni tahmin oluştur
    console.log(`Tahmin oluşturuluyor...`);
    const prediction = new UserPrediction({
      userId,
      matchId: match._id.toString(), // Match tablosundaki _id kullan
      fixtureId: match.fixtureId, // Eğer varsa
      homeScore,
      awayScore,
      predictedResult,
      status: 'active',
      changeCount: 0,
      predictedAt: new Date()
    });

    console.log(`Tahmin objesi:`, {
      userId: prediction.userId,
      matchId: prediction.matchId,
      fixtureId: prediction.fixtureId,
      homeScore: prediction.homeScore,
      awayScore: prediction.awayScore,
      predictedResult: prediction.predictedResult
    });

    await prediction.save();
    console.log(`Tahmin başarıyla kaydedildi. ID: ${prediction._id}`);

    return ResponseUtil.success(res, 'Tahmin başarıyla oluşturuldu', { 
      prediction,
      matchInfo: {
        id: match._id,
        tffId: match.tffId,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        matchDate: match.matchDate,
        matchTime: match.matchTime
      }
    }, 201);

  } catch (error) {
    console.error('Tahmin oluşturma hatası:', error);
    
    // Daha detaylı hata mesajları
    if (error.name === 'ValidationError') {
      return ResponseUtil.badRequest(res, `Veri doğrulama hatası: ${error.message}`);
    }
    
    if (error.name === 'MongoError' && error.code === 11000) {
      return ResponseUtil.badRequest(res, 'Bu maç için zaten tahmin yapmışsınız');
    }
    
    return ResponseUtil.error(res, `Sunucu hatası: ${error.message}`, 500);
  }
});

/**
 * @swagger
 * /api/v1/predictions/{predictionId}:
 *   put:
 *     summary: Tahmin güncelle
 *     tags: [User Predictions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: predictionId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tahmin ID'si
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - homeScore
 *               - awayScore
 *             properties:
 *               homeScore:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 99
 *               awayScore:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 99
 *     responses:
 *       200:
 *         description: Tahmin başarıyla güncellendi
 *       400:
 *         description: Geçersiz veri
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Tahmin güncellenemez (kural ihlali)
 *       404:
 *         description: Tahmin bulunamadı
 *       500:
 *         description: Sunucu hatası
 */
router.put('/:predictionId', authenticateToken, requireUserOrAdmin, async (req, res) => {
  try {
    const { predictionId } = req.params;
    const { homeScore, awayScore } = req.body;
    const userId = (req as any).user.userId;
    const userRole = (req as any).user.role;

    // Veri doğrulama
    if (homeScore === undefined || awayScore === undefined) {
      return ResponseUtil.badRequest(res, 'Ev sahibi skor ve deplasman skor gerekli');
    }

    if (homeScore < 0 || homeScore > 99 || awayScore < 0 || awayScore > 99) {
      return ResponseUtil.badRequest(res, 'Skor değerleri 0-99 arasında olmalıdır');
    }

    // Tahmini bul
    const prediction = await UserPrediction.findById(predictionId);
    if (!prediction || prediction.isDeleted) {
      return ResponseUtil.notFound(res, 'Tahmin bulunamadı');
    }

    // Kullanıcı kendi tahminini mi güncelliyor?
    if (prediction.userId !== userId && userRole !== 'admin') {
      return ResponseUtil.forbidden(res, 'Sadece kendi tahmininizi güncelleyebilirsiniz');
    }

    // Maçı kontrol et - önce _id ile, sonra tffId ile dene
    let match = await Match.findById(prediction.matchId);
    
    // Eğer _id ile bulunamazsa, tffId ile dene
    if (!match && prediction.matchId.match(/^[0-9a-fA-F]{24}$/) === false) {
      match = await Match.findOne({ tffId: prediction.matchId, isDeleted: false });
    }
    
    if (!match || match.isDeleted) {
      return ResponseUtil.notFound(res, 'Maç bulunamadı');
    }

    // Sistem ayarlarını al
    const systemSettings = await SystemSettings.getActiveSettings();
    if (!systemSettings) {
      return ResponseUtil.error(res, 'Sistem ayarları bulunamadı', 500);
    }

    // Admin değilse kuralları kontrol et
    if (userRole !== 'admin') {
      // Maç başladı mı kontrol et
      const now = new Date();
      const matchStartTime = new Date(match.matchDate);
      const matchTimeParts = match.matchTime.split(':');
      matchStartTime.setHours(parseInt(matchTimeParts[0]) || 0, parseInt(matchTimeParts[1]) || 0);

      if (now >= matchStartTime && !systemSettings.predictionChangeRules.allowChangesAfterMatchStart) {
        return ResponseUtil.forbidden(res, 'Maç başladıktan sonra tahmin değiştirilemez');
      }

      // Sınırsız değişiklik var mı?
      if (!systemSettings.predictionChangeRules.allowUnlimitedChanges) {
        // Bir kez değiştirilmiş mi?
        if (prediction.changeCount >= 1) {
          return ResponseUtil.forbidden(res, 'Tahmin sadece bir kez değiştirilebilir');
        }
      }
    }

    // Tahmini güncelle
    await (prediction as any).updatePrediction(homeScore, awayScore);

    return ResponseUtil.success(res, 'Tahmin başarıyla güncellendi', { prediction });

  } catch (error) {
    console.error('Tahmin güncelleme hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/predictions/user/{userId}:
 *   get:
 *     summary: Kullanıcının tahminlerini getir
 *     tags: [User Predictions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID'si
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, changed, cancelled]
 *         description: Tahmin durumu filtresi
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Sayfa başına tahmin sayısı
 *     responses:
 *       200:
 *         description: Kullanıcı tahminleri başarıyla getirildi
 *       401:
 *         description: Yetkilendirme hatası
 *       500:
 *         description: Sunucu hatası
 */
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { status, limit = 100 } = req.query;
    const currentUserId = (req as any).user.userId;
    const userRole = (req as any).user.role;

    // Kullanıcı kendi tahminlerini mi görüntülüyor?
    if (userId !== currentUserId && userRole !== 'admin') {
      return ResponseUtil.forbidden(res, 'Sadece kendi tahminlerinizi görüntüleyebilirsiniz');
    }

    const options: any = {};
    if (status) options.status = status;
    if (limit) options.limit = parseInt(limit as string);

    const predictions = await UserPrediction.findByUser(userId, options);

    return ResponseUtil.success(res, 'Kullanıcı tahminleri başarıyla getirildi', { predictions });

  } catch (error) {
    console.error('Kullanıcı tahminleri hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/predictions/match/{matchId}:
 *   get:
 *     summary: Maç için yapılan tahminleri getir
 *     tags: [User Predictions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: matchId
 *         required: true
 *         schema:
 *           type: string
 *         description: Maç ID'si
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, changed, cancelled]
 *         description: Tahmin durumu filtresi
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 1000
 *         description: Sayfa başına tahmin sayısı
 *     responses:
 *       200:
 *         description: Maç tahminleri başarıyla getirildi
 *       401:
 *         description: Yetkilendirme hatası
 *       500:
 *         description: Sunucu hatası
 */
router.get('/match/:matchId', authenticateToken, async (req, res) => {
  try {
    const { matchId } = req.params;
    const { status, limit = 1000 } = req.query;

    const options: any = {};
    if (status) options.status = status;
    if (limit) options.limit = parseInt(limit as string);

    const predictions = await UserPrediction.findByMatch(matchId, options);

    return ResponseUtil.success(res, 'Maç tahminleri başarıyla getirildi', { predictions });

  } catch (error) {
    console.error('Maç tahminleri hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/predictions/my:
 *   get:
 *     summary: Mevcut kullanıcının tahminlerini getir
 *     tags: [User Predictions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, changed, cancelled]
 *         description: Tahmin durumu filtresi
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Sayfa başına tahmin sayısı
 *     responses:
 *       200:
 *         description: Kullanıcı tahminleri başarıyla getirildi
 *       401:
 *         description: Yetkilendirme hatası
 *       500:
 *         description: Sunucu hatası
 */
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.userId;
    const { status, limit = 100 } = req.query;

    const options: any = {};
    if (status) options.status = status;
    if (limit) options.limit = parseInt(limit as string);

    const predictions = await UserPrediction.findByUser(userId, options);

    return ResponseUtil.success(res, 'Tahminleriniz başarıyla getirildi', { predictions });

  } catch (error) {
    console.error('Kullanıcı tahminleri hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

export default router;
