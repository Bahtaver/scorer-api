import express from 'express';
import { SystemSettings } from '../models/SystemSettings';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';
import { ResponseUtil } from '../utils/response';

const router = express.Router();

// Tüm admin ayarları endpoint'leri için admin rolü gerekli
router.use(authenticateToken, requireRole(['admin']));

/**
 * @swagger
 * /api/v1/admin/settings:
 *   get:
 *     summary: Mevcut sistem ayarlarını getir
 *     tags: [Admin Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sistem ayarları başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Admin yetkisi gerekli
 *       500:
 *         description: Sunucu hatası
 */
router.get('/', async (req, res) => {
  try {
    const settings = await SystemSettings.getActiveSettings();
    
    if (!settings) {
      // İlk kez ayar oluşturuluyorsa varsayılan ayarları oluştur
      const defaultSettings = await SystemSettings.create({
        predictionTimeRules: {
          allowPredictionsAfterMatchStart: false
        },
        predictionChangeRules: {
          allowUnlimitedChanges: false,
          allowChangesAfterMatchStart: false
        },
        systemSettings: {
          predictionPoints: {
            exactScore: 10,
            correctResult: 3,
            wrongPrediction: 0
          },
          maxPredictionsPerMatch: 1
        },
        updatedBy: (req as any).user.userId,
        isActive: true
      });
      
      return ResponseUtil.success(res, 'Varsayılan sistem ayarları oluşturuldu', { settings: defaultSettings });
    }

    return ResponseUtil.success(res, 'Sistem ayarları başarıyla getirildi', { settings });

  } catch (error) {
    console.error('Sistem ayarları getirme hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/admin/settings:
 *   put:
 *     summary: Sistem ayarlarını güncelle
 *     tags: [Admin Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               predictionTimeRules:
 *                 type: object
 *                 properties:
 *                   allowPredictionsAfterMatchStart:
 *                     type: boolean
 *                     description: Maç başladıktan sonra tahmin yapılabilir mi?
 *               predictionChangeRules:
 *                 type: object
 *                 properties:
 *                   allowUnlimitedChanges:
 *                     type: boolean
 *                     description: Sınırsız değişiklik mi?
 *                   allowChangesAfterMatchStart:
 *                     type: boolean
 *                     description: Maç başladıktan sonra değiştirilebilir mi?
 *               systemSettings:
 *                 type: object
 *                 properties:
 *                   predictionPoints:
 *                     type: object
 *                     properties:
 *                       exactScore:
 *                         type: number
 *                         minimum: 0
 *                         description: Tam skor tahmini puanı
 *                       correctResult:
 *                         type: number
 *                         minimum: 0
 *                         description: Doğru sonuç tahmini puanı
 *                       wrongPrediction:
 *                         type: number
 *                         minimum: 0
 *                         description: Yanlış tahmin puanı
 *                   maxPredictionsPerMatch:
 *                     type: number
 *                     minimum: 1
 *                     maximum: 10
 *                     description: Maç başına maksimum tahmin sayısı
 *     responses:
 *       200:
 *         description: Sistem ayarları başarıyla güncellendi
 *       400:
 *         description: Geçersiz veri
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Admin yetkisi gerekli
 *       500:
 *         description: Sunucu hatası
 */
router.put('/', async (req, res) => {
  try {
    const {
      predictionTimeRules,
      predictionChangeRules,
      systemSettings
    } = req.body;

    const adminId = (req as any).user.userId;

    // Veri doğrulama
    if (predictionTimeRules && typeof predictionTimeRules.allowPredictionsAfterMatchStart !== 'boolean') {
      return ResponseUtil.badRequest(res, 'Geçersiz tahmin zamanı kuralı');
    }

    if (predictionChangeRules) {
      if (typeof predictionChangeRules.allowUnlimitedChanges !== 'boolean') {
        return ResponseUtil.badRequest(res, 'Geçersiz sınırsız değişiklik kuralı');
      }
      if (typeof predictionChangeRules.allowChangesAfterMatchStart !== 'boolean') {
        return ResponseUtil.badRequest(res, 'Geçersiz maç sonrası değişiklik kuralı');
      }
    }

    if (systemSettings) {
      if (systemSettings.predictionPoints) {
        const { exactScore, correctResult, wrongPrediction } = systemSettings.predictionPoints;
        
        if (exactScore !== undefined && (typeof exactScore !== 'number' || exactScore < 0)) {
          return ResponseUtil.badRequest(res, 'Geçersiz tam skor puanı');
        }
        if (correctResult !== undefined && (typeof correctResult !== 'number' || correctResult < 0)) {
          return ResponseUtil.badRequest(res, 'Geçersiz doğru sonuç puanı');
        }
        if (wrongPrediction !== undefined && (typeof wrongPrediction !== 'number' || wrongPrediction < 0)) {
          return ResponseUtil.badRequest(res, 'Geçersiz yanlış tahmin puanı');
        }
      }

      if (systemSettings.maxPredictionsPerMatch !== undefined) {
        if (typeof systemSettings.maxPredictionsPerMatch !== 'number' || 
            systemSettings.maxPredictionsPerMatch < 1 || 
            systemSettings.maxPredictionsPerMatch > 10) {
          return ResponseUtil.badRequest(res, 'Maksimum tahmin sayısı 1-10 arasında olmalıdır');
        }
      }
    }

    // Ayarları güncelle
    const updatedSettings = await SystemSettings.updateActiveSettings({
      predictionTimeRules,
      predictionChangeRules,
      systemSettings
    }, adminId);

    return ResponseUtil.success(res, 'Sistem ayarları başarıyla güncellendi', { settings: updatedSettings });

  } catch (error) {
    console.error('Sistem ayarları güncelleme hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/admin/settings/reset:
 *   post:
 *     summary: Sistem ayarlarını varsayılan değerlere sıfırla
 *     tags: [Admin Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sistem ayarları varsayılan değerlere sıfırlandı
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Admin yetkisi gerekli
 *       500:
 *         description: Sunucu hatası
 */
router.post('/reset', async (req, res) => {
  try {
    const adminId = (req as any).user.userId;

    const defaultSettings = {
      predictionTimeRules: {
        allowPredictionsAfterMatchStart: false
      },
      predictionChangeRules: {
        allowUnlimitedChanges: false,
        allowChangesAfterMatchStart: false
      },
      systemSettings: {
        predictionPoints: {
          exactScore: 10,
          correctResult: 3,
          wrongPrediction: 0
        },
        maxPredictionsPerMatch: 1
      }
    };

    const resetSettings = await SystemSettings.updateActiveSettings(defaultSettings, adminId);

    return ResponseUtil.success(res, 'Sistem ayarları varsayılan değerlere sıfırlandı', { settings: resetSettings });

  } catch (error) {
    console.error('Sistem ayarları sıfırlama hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/admin/settings/history:
 *   get:
 *     summary: Sistem ayarları güncelleme geçmişini getir
 *     tags: [Admin Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Güncelleme geçmişi başarıyla getirildi
 *       401:
 *         description: Yetkilendirme hatası
 *       403:
 *         description: Admin yetkisi gerekli
 *       500:
 *         description: Sunucu hatası
 */
router.get('/history', async (req, res) => {
  try {
    // Tüm ayar versiyonlarını getir (aktif olmayanlar dahil)
    const allSettings = await SystemSettings.find({})
      .sort({ updatedAt: -1 })
      .select('-__v')
      .limit(50); // Son 50 güncelleme

    return ResponseUtil.success(res, 'Güncelleme geçmişi başarıyla getirildi', { history: allSettings });

  } catch (error) {
    console.error('Güncelleme geçmişi hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

export default router;
