import express from 'express';
import { TFFScrapingService } from '../services/tffScrapingService';
import { Match } from '../models/Match';
import { Fixture } from '../models/Fixture';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';
import { ResponseUtil } from '../utils/response';

const router = express.Router();

/**
 * @swagger
 * /api/v1/tff/scrape:
 *   post:
 *     summary: TFF verilerini çek
 *     tags: [TFF Data Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [all, matches]
 *                 default: all
 *     responses:
 *       200:
 *         description: Veri çekme başarılı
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
router.post('/scrape', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { type = 'all' } = req.body;
    
    console.log(`TFF scraping başlatılıyor... Tip: ${type}`);
    
    const result = await TFFScrapingService.scrapeAllData({
      competition: 'Trendyol Süper Lig',
      season: '2024-2025'
    });

    if (result.success) {
      return ResponseUtil.success(res, 'TFF veri çekme başarılı', result.data, 200);
    } else {
      return ResponseUtil.error(res, result.message || 'Veri çekme başarısız', 500);
    }
  } catch (error) {
    console.error('TFF scraping hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/scrape-fixtures:
 *   post:
 *     summary: TFF tüm haftaların fikstürünü çek
 *     tags: [TFF Data Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Fikstür veri çekme başarılı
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
router.post('/scrape-fixtures', authenticateToken, requireAdmin, async (req, res) => {
  try {
    console.log('TFF fikstür scraping başlatılıyor...');
    
    const result = await TFFScrapingService.scrapeAllFixtures({
      competition: 'Trendyol Süper Lig',
      season: '2024-2025'
    });

    if (result.success) {
      return ResponseUtil.success(res, 'TFF fikstür veri çekme başarılı', result.data, 200);
    } else {
      return ResponseUtil.error(res, result.message || 'Fikstür veri çekme başarısız', 500);
    }
  } catch (error) {
    console.error('TFF fikstür scraping hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/matches:
 *   get:
 *     summary: Tüm maçları listele
 *     tags: [TFF Data Management]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [scheduled, live, finished, postponed, cancelled]
 *         description: Maç durumu filtresi
 *       - in: query
 *         name: competition
 *         schema:
 *           type: string
 *         description: Lig filtresi
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *         description: Sezon filtresi
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Sayfa başına maç sayısı
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Sayfa numarası
 *     responses:
 *       200:
 *         description: Maç listesi başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       500:
 *         description: Sunucu hatası
 */
router.get('/matches', async (req, res) => {
  try {
    const { status, competition, season, limit = 50, page = 1 } = req.query;
    
    const filter: any = { isDeleted: false };
    
    if (status) filter.status = status;
    if (competition) filter.competition = competition;
    if (season) filter.season = season;
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const matches = await Match.find(filter)
      .sort({ matchDate: -1, matchTime: -1 })
      .skip(skip)
      .limit(Number(limit));
    
    const total = await Match.countDocuments(filter);
    
    return ResponseUtil.success(res, 'Maç listesi başarıyla getirildi', {
      matches,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    }, 200);
  } catch (error) {
    console.error('Maç listesi hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/matches/today:
 *   get:
 *     summary: Bugünkü maçları getir
 *     tags: [TFF Data Management]
 *     responses:
 *       200:
 *         description: Bugünkü maçlar başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       500:
 *         description: Sunucu hatası
 */
router.get('/matches/today', async (req, res) => {
  try {
    const matches = await Match.findTodayMatches();
    return ResponseUtil.success(res, 'Bugünkü maçlar başarıyla getirildi', { matches }, 200);
  } catch (error) {
    console.error('Bugünkü maçlar hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/matches/live:
 *   get:
 *     summary: Canlı maçları getir
 *     tags: [TFF Data Management]
 *     responses:
 *       200:
 *         description: Canlı maçlar başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       500:
 *         description: Sunucu hatası
 */
router.get('/matches/live', async (req, res) => {
  try {
    const matches = await Match.findLiveMatches();
    return ResponseUtil.success(res, 'Canlı maçlar başarıyla getirildi', { matches }, 200);
  } catch (error) {
    console.error('Canlı maçlar hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/matches/week:
 *   get:
 *     summary: Bu haftaki maçları getir
 *     tags: [TFF Data Management]
 *     responses:
 *       200:
 *         description: Bu haftaki maçlar başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       500:
 *         description: Sunucu hatası
 */
router.get('/matches/week', async (req, res) => {
  try {
    const matches = await Match.findThisWeekMatches();
    return ResponseUtil.success(res, 'Bu haftaki maçlar başarıyla getirildi', { matches }, 200);
  } catch (error) {
    console.error('Bu haftaki maçlar hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/matches/{id}:
 *   get:
 *     summary: Maç detayını getir
 *     tags: [TFF Data Management]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Maç ID'si
 *     responses:
 *       200:
 *         description: Maç detayı başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       404:
 *         description: Maç bulunamadı
 *       500:
 *         description: Sunucu hatası
 */
router.get('/matches/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const match = await Match.findById(id);
    
    if (!match || match.isDeleted) {
      return ResponseUtil.notFound(res, 'Maç bulunamadı');
    }
    
    return ResponseUtil.success(res, 'Maç detayı başarıyla getirildi', { match }, 200);
  } catch (error) {
    console.error('Maç detayı hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/fixtures:
 *   get:
 *     summary: Tüm fikstürü listele
 *     tags: [TFF Data Management]
 *     parameters:
 *       - in: query
 *         name: competition
 *         schema:
 *           type: string
 *         description: Lig filtresi
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *         description: Sezon filtresi
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Sayfa başına maç sayısı
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Sayfa numarası
 *     responses:
 *       200:
 *         description: Fikstür listesi başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       500:
 *         description: Sunucu hatası
 */
router.get('/fixtures', async (req, res) => {
  try {
    const { competition, season, limit = 100, page = 1 } = req.query;
    
    const filter: any = { isDeleted: false };
    
    if (competition) filter.competition = competition;
    if (season) filter.season = season;
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const fixtures = await Fixture.find(filter)
      .sort({ week: 1, matchDate: 1, matchTime: 1 })
      .skip(skip)
      .limit(Number(limit));
    
    const total = await Fixture.countDocuments(filter);
    
    return ResponseUtil.success(res, 'Fikstür listesi başarıyla getirildi', {
      fixtures,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    }, 200);
  } catch (error) {
    console.error('Fikstür listesi hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/fixtures/week/{week}:
 *   get:
 *     summary: Belirli haftanın fikstürünü getir
 *     tags: [TFF Data Management]
 *     parameters:
 *       - in: path
 *         name: week
 *         required: true
 *         schema:
 *           type: integer
 *         description: Hafta numarası (1-34)
 *     responses:
 *       200:
 *         description: Hafta fikstürü başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       404:
 *         description: Hafta bulunamadı
 *       500:
 *         description: Sunucu hatası
 */
router.get('/fixtures/week/:week', async (req, res) => {
  try {
    const { week } = req.params;
    const weekNumber = parseInt(week);
    
    if (weekNumber < 1 || weekNumber > 34) {
      return ResponseUtil.badRequest(res, 'Hafta numarası 1-34 arasında olmalıdır');
    }
    
    const fixtures = await Fixture.findByWeek(weekNumber);
    
    if (fixtures.length === 0) {
      return ResponseUtil.notFound(res, `${weekNumber}. hafta fikstürü bulunamadı`);
    }
    
    return ResponseUtil.success(res, `${weekNumber}. hafta fikstürü başarıyla getirildi`, { fixtures }, 200);
  } catch (error) {
    console.error('Hafta fikstürü hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/fixtures/team/{team}:
 *   get:
 *     summary: Belirli takımın fikstürünü getir
 *     tags: [TFF Data Management]
 *     parameters:
 *       - in: path
 *         name: team
 *         required: true
 *         schema:
 *           type: string
 *         description: Takım adı
 *     responses:
 *       200:
 *         description: Takım fikstürü başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       404:
 *         description: Takım bulunamadı
 *       500:
 *         description: Sunucu hatası
 */
router.get('/fixtures/team/:team', async (req, res) => {
  try {
    const { team } = req.params;
    
    const fixtures = await Fixture.findByTeam(team);
    
    if (fixtures.length === 0) {
      return ResponseUtil.notFound(res, `${team} takımının fikstürü bulunamadı`);
    }
    
    return ResponseUtil.success(res, `${team} takımının fikstürü başarıyla getirildi`, { fixtures }, 200);
  } catch (error) {
    console.error('Takım fikstürü hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

/**
 * @swagger
 * /api/v1/tff/test-match-id:
 *   get:
 *     summary: Maç ID test endpoint'i
 *     tags: [TFF Data Management]
 *     description: Tahmin sistemi için maç ID'lerini test et
 *     responses:
 *       200:
 *         description: Maç ID test sonuçları
 *       500:
 *         description: Sunucu hatası
 */
router.get('/test-match-id', async (req, res) => {
  try {
    // Son 5 maçı getir
    const matches = await Match.find({ isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('_id tffId homeTeam awayTeam matchDate matchTime status');
    
    // Son 5 fikstürü getir
    const fixtures = await Fixture.find({ isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('_id tffId homeTeam awayTeam matchDate matchTime status');
    
    return ResponseUtil.success(res, 'Maç ID test sonuçları', {
      matches: matches.map(match => ({
        _id: match._id,
        tffId: match.tffId,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        matchDate: match.matchDate,
        matchTime: match.matchTime,
        status: match.status
      })),
      fixtures: fixtures.map(fixture => ({
        _id: fixture._id,
        tffId: fixture.tffId,
        homeTeam: fixture.homeTeam,
        awayTeam: fixture.awayTeam,
        matchDate: fixture.matchDate,
        matchTime: fixture.matchTime,
        status: fixture.status
      })),
      info: {
        message: 'Tahmin yaparken matchId olarak _id veya tffId kullanabilirsiniz',
        example: {
          matchId: 'match._id veya match.tffId',
          homeScore: 2,
          awayScore: 1
        }
      }
    }, 200);
  } catch (error) {
    console.error('Maç ID test hatası:', error);
    return ResponseUtil.error(res, 'Sunucu hatası', 500);
  }
});

export default router;
