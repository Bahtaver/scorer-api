import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { 
  authenticateToken, 
  requireAdmin, 
  requireUserOrAdmin, 
  requireOwnership,
  updateSessionActivity,
  tokenExpirationWarning
} from '../middleware/authMiddleware';
import { ResponseUtil } from '../utils/response';
import { BaseRepositoryImpl } from '../utils/baseRepository';

const router = Router();
// User repository kullanımı için doğrudan User model'i kullanacağız

/**
 * @swagger
 * /api/v1/users:
 *   get:
 *     tags: [Users]
 *     summary: Kullanıcıları listele
 *     description: Tüm kullanıcıları listeler (admin) veya sadece kendi profilini (user)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Sayfa numarası
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Sayfa başına kayıt sayısı
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, user]
 *         description: Rol filtreleme
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Arama terimi (ad, soyad, email)
 *     responses:
 *       200:
 *         description: Kullanıcılar başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu işlem için yetki yok
 */
router.get('/', 
  authenticateToken, 
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { role: userRole } = req.user;
      const { page = 1, limit = 10, role, search } = req.query;

      // Admin tüm kullanıcıları görebilir, user sadece kendini
      if (userRole === 'admin') {
        const filter: any = { isDeleted: false };
        
        if (role) filter.role = role;
        if (search) {
          filter.$or = [
            { firstName: { $regex: search, $options: 'i' } },
            { lastName: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
          ];
        }

        // Pagination ile kullanıcıları getir
        const pageNum = Number(page);
        const limitNum = Number(limit);
        const skip = (pageNum - 1) * limitNum;

        const users = await User.find(filter)
          .select('-password')
          .skip(skip)
          .limit(limitNum)
          .sort({ createdAt: -1 });

        const total = await User.countDocuments(filter);

        const paginatedUsers = {
          data: users,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            pages: Math.ceil(total / limitNum)
          }
        };

        ResponseUtil.success(res, 'Kullanıcılar başarıyla getirildi', users);
      } else {
        // User sadece kendi profilini görebilir
        const user = await User.findById(req.user.userId).select('-password');
        if (!user) {
          return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
        }

        ResponseUtil.success(res, 'Kullanıcı bilgileri getirildi', user);
      }

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcılar getirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Kullanıcı detayını getir
 *     description: Belirli bir kullanıcının detaylarını getirir
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     responses:
 *       200:
 *         description: Kullanıcı detayı başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu kullanıcıya erişim yetkisi yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.get('/:id', 
  authenticateToken, 
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;
      const { role: userRole, userId } = req.user;

      // Admin tüm kullanıcıları görebilir, user sadece kendini
      if (userRole !== 'admin' && id !== userId) {
        return ResponseUtil.forbidden(res, 'Bu kullanıcıya erişim yetkiniz yok');
      }

      const user = await User.findById(id).select('-password');
      if (!user || (user as any).isDeleted) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      ResponseUtil.success(res, 'Kullanıcı detayı getirildi', user);

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcı detayı getirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   put:
 *     tags: [Users]
 *     summary: Kullanıcı bilgilerini güncelle
 *     description: Belirli bir kullanıcının bilgilerini günceller
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *               phoneNumber:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               preferences:
 *                 type: object
 *     responses:
 *       200:
 *         description: Kullanıcı başarıyla güncellendi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu kullanıcıyı güncelleme yetkisi yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.put('/:id', 
  authenticateToken, 
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;
      const { role: userRole, userId } = req.user;
      const updateData = req.body;

      // Admin tüm kullanıcıları güncelleyebilir, user sadece kendini
      if (userRole !== 'admin' && id !== userId) {
        return ResponseUtil.forbidden(res, 'Bu kullanıcıyı güncelleme yetkiniz yok');
      }

      // Hassas alanları güncellemeyi engelle
      delete updateData.password;
      delete updateData.role;
      delete updateData.email;
      delete updateData.isActive;
      delete updateData.isEmailVerified;

      const user = await User.findByIdAndUpdate(
        id,
        updateData,
        { new: true, runValidators: true }
      ).select('-password');

      if (!user) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      ResponseUtil.success(res, 'Kullanıcı başarıyla güncellendi', user);

    } catch (error) {
      if (error instanceof Error) {
        ResponseUtil.validationError(res, error.message);
      } else {
        ResponseUtil.error(res, 'Kullanıcı güncellenemedi', 500);
      }
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   delete:
 *     tags: [Users]
 *     summary: Kullanıcıyı sil (soft delete)
 *     description: Belirli bir kullanıcıyı soft delete yapar
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     responses:
 *       200:
 *         description: Kullanıcı başarıyla silindi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu kullanıcıyı silme yetkisi yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.delete('/:id', 
  authenticateToken, 
  requireAdmin,
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;

      // Kendini silmeye çalışıyorsa engelle
      if (id === req.user.userId) {
        return ResponseUtil.forbidden(res, 'Kendinizi silemezsiniz');
      }

      const user = await User.findById(id);
      if (!user || (user as any).isDeleted) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      // Soft delete
      (user as any).isDeleted = true;
      await user.save();

      ResponseUtil.success(res, 'Kullanıcı başarıyla silindi', null);

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcı silinemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}/activate:
 *   post:
 *     tags: [Users]
 *     summary: Kullanıcıyı aktifleştir
 *     description: Deaktif edilmiş kullanıcıyı aktifleştirir
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     responses:
 *       200:
 *         description: Kullanıcı başarıyla aktifleştirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu işlem için yetki yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.post('/:id/activate', 
  authenticateToken, 
  requireAdmin,
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;

      const user = await User.findById(id);
      if (!user || (user as any).isDeleted) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      if (user.isActive) {
        return ResponseUtil.badRequest(res, 'Kullanıcı zaten aktif');
      }

      user.isActive = true;
      await user.save();

      ResponseUtil.success(res, 'Kullanıcı başarıyla aktifleştirildi', user);

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcı aktifleştirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}/deactivate:
 *   post:
 *     tags: [Users]
 *     summary: Kullanıcıyı deaktifleştir
 *     description: Aktif kullanıcıyı deaktifleştirir
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     responses:
 *       200:
 *         description: Kullanıcı başarıyla deaktifleştirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu işlem için yetki yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.post('/:id/deactivate', 
  authenticateToken, 
  requireAdmin,
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;

      // Kendini deaktif etmeye çalışıyorsa engelle
      if (id === req.user.userId) {
        return ResponseUtil.forbidden(res, 'Kendinizi deaktif edemezsiniz');
      }

      const user = await User.findById(id);
      if (!user || (user as any).isDeleted) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      if (!user.isActive) {
        return ResponseUtil.badRequest(res, 'Kullanıcı zaten deaktif');
      }

      user.isActive = false;
      await user.save();

      ResponseUtil.success(res, 'Kullanıcı başarıyla deaktifleştirildi', user);

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcı deaktifleştirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/{id}/change-role:
 *   post:
 *     tags: [Users]
 *     summary: Kullanıcı rolünü değiştir
 *     description: Kullanıcının rolünü değiştirir (sadece admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Kullanıcı ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [admin, user]
 *                 description: Yeni rol
 *     responses:
 *       200:
 *         description: Kullanıcı rolü başarıyla değiştirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu işlem için yetki yok
 *       404:
 *         description: Kullanıcı bulunamadı
 */
router.post('/:id/change-role', 
  authenticateToken, 
  requireAdmin,
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!role || !['admin', 'user'].includes(role)) {
        return ResponseUtil.validationError(res, 'Geçerli bir rol gerekli');
      }

      // Kendinin rolünü değiştirmeye çalışıyorsa engelle
      if (id === req.user.userId) {
        return ResponseUtil.forbidden(res, 'Kendi rolünüzü değiştiremezsiniz');
      }

      const user = await User.findById(id);
      if (!user || (user as any).isDeleted) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      if (user.role === role) {
        return ResponseUtil.badRequest(res, 'Kullanıcı zaten bu role sahip');
      }

      user.role = role;
      await user.save();

      ResponseUtil.success(res, 'Kullanıcı rolü başarıyla değiştirildi', user);

    } catch (error) {
      ResponseUtil.error(res, 'Kullanıcı rolü değiştirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/profile:
 *   get:
 *     tags: [Users]
 *     summary: Kendi profil bilgilerini getir
 *     description: Giriş yapmış kullanıcının kendi profil bilgilerini getirir
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profil bilgileri başarıyla getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.get('/profile', 
  authenticateToken, 
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { userId } = req.user;

      const user = await User.findById(userId).select('-password');
      if (!user) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      ResponseUtil.success(res, 'Profil bilgileri getirildi', user);

    } catch (error) {
      ResponseUtil.error(res, 'Profil bilgileri getirilemedi', 500);
    }
  }
);

/**
 * @swagger
 * /api/v1/users/profile:
 *   put:
 *     tags: [Users]
 *     summary: Kendi profil bilgilerini güncelle
 *     description: Giriş yapmış kullanıcının kendi profil bilgilerini günceller
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *               phoneNumber:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               preferences:
 *                 type: object
 *     responses:
 *       200:
 *         description: Profil başarıyla güncellendi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.put('/profile', 
  authenticateToken, 
  updateSessionActivity, 
  tokenExpirationWarning,
  async (req: any, res: Response) => {
    try {
      const { userId } = req.user;
      const updateData = req.body;

      // Hassas alanları güncellemeyi engelle
      delete updateData.password;
      delete updateData.role;
      delete updateData.email;
      delete updateData.isActive;
      delete updateData.isEmailVerified;

      const user = await User.findByIdAndUpdate(
        userId,
        updateData,
        { new: true, runValidators: true }
      ).select('-password');

      if (!user) {
        return ResponseUtil.notFound(res, 'Kullanıcı bulunamadı');
      }

      ResponseUtil.success(res, 'Profil başarıyla güncellendi', user);

    } catch (error) {
      if (error instanceof Error) {
        ResponseUtil.validationError(res, error.message);
      } else {
        ResponseUtil.error(res, 'Profil güncellenemedi', 500);
      }
    }
  }
);

export default router;
