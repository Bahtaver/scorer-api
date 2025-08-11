import express from 'express';
import { Match } from '../models/Match';
import { SystemSettings } from '../models/SystemSettings';
import { UserPrediction } from '../models/UserPrediction';
import { User } from '../models/User';
import { mockMatches, mockSystemSettings, mockUsers } from '../utils/mockData';
import { ResponseUtil } from '../utils/response';

const router = express.Router();

/**
 * @swagger
 * /api/v1/test/setup-mock-data:
 *   post:
 *     summary: Test için mock verileri yükle
 *     tags: [Test]
 *     responses:
 *       200:
 *         description: Mock veriler başarıyla yüklendi
 */
router.post('/setup-mock-data', async (req, res) => {
  try {
    console.log('🔄 Mock veriler yükleniyor...');

    // 1. Mock maçları yükle
    console.log('📊 Mock maçlar yükleniyor...');
    for (const mockMatch of mockMatches) {
      await Match.findOneAndUpdate(
        { tffId: mockMatch.tffId },
        mockMatch,
        { upsert: true, new: true }
      );
    }
    console.log(`✅ ${mockMatches.length} mock maç yüklendi`);

    // 2. Mock sistem ayarlarını yükle
    console.log('⚙️ Mock sistem ayarları yükleniyor...');
    await SystemSettings.findOneAndUpdate(
      { isActive: true },
      mockSystemSettings,
      { upsert: true, new: true }
    );
    console.log('✅ Mock sistem ayarları yüklendi');

    // 3. Mock kullanıcıları yükle (şifre hash'lenmeden)
    console.log('👥 Mock kullanıcılar yükleniyor...');
    for (const mockUser of mockUsers) {
      await User.findOneAndUpdate(
        { email: mockUser.email },
        mockUser,
        { upsert: true, new: true }
      );
    }
    console.log(`✅ ${mockUsers.length} mock kullanıcı yüklendi`);

    return ResponseUtil.success(res, 'Mock veriler başarıyla yüklendi', {
      matches: mockMatches.length,
      systemSettings: true,
      users: mockUsers.length
    });

  } catch (error) {
    console.error('❌ Mock veri yükleme hatası:', error);
    return ResponseUtil.error(res, 'Mock veri yükleme hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/test/status:
 *   get:
 *     summary: Test sistemi durumunu kontrol et
 *     tags: [Test]
 *     responses:
 *       200:
 *         description: Sistem durumu
 */
router.get('/status', async (req, res) => {
  try {
    const matchCount = await Match.countDocuments();
    const systemSettings = await SystemSettings.findOne({ isActive: true });
    const userCount = await User.countDocuments();
    const predictionCount = await UserPrediction.countDocuments();

    return ResponseUtil.success(res, 'Sistem durumu', {
      matches: matchCount,
      systemSettings: !!systemSettings,
      users: userCount,
      predictions: predictionCount,
      mockDataLoaded: matchCount > 0 && !!systemSettings
    });

  } catch (error) {
    console.error('❌ Durum kontrol hatası:', error);
    return ResponseUtil.error(res, 'Durum kontrol hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/test/clear-mock-data:
 *   delete:
 *     summary: Test verilerini temizle
 *     tags: [Test]
 *     responses:
 *       200:
 *         description: Test verileri temizlendi
 */
router.delete('/clear-mock-data', async (req, res) => {
  try {
    console.log('🗑️ Test verileri temizleniyor...');

    // Mock maçları temizle
    const mockTffIds = mockMatches.map(m => m.tffId);
    await Match.deleteMany({ tffId: { $in: mockTffIds } });
    console.log('✅ Mock maçlar temizlendi');

    // Mock kullanıcıları temizle
    const mockEmails = mockUsers.map(u => u.email);
    await User.deleteMany({ email: { $in: mockEmails } });
    console.log('✅ Mock kullanıcılar temizlendi');

    // Tahminleri temizle
    await UserPrediction.deleteMany({});
    console.log('✅ Tahminler temizlendi');

    return ResponseUtil.success(res, 'Test verileri temizlendi');

  } catch (error) {
    console.error('❌ Test veri temizleme hatası:', error);
    return ResponseUtil.error(res, 'Test veri temizleme hatası', 500);
  }
});

export default router;
