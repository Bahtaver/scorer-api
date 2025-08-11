import { Router, Request, Response } from 'express';
import { AuthService, LoginRequest, RegisterRequest } from '../services/authService';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';
import { ResponseUtil } from '../utils/response';
import { ErrorHandler } from '../middleware/errorHandler';

const router = Router();

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Yeni kullanıcı kaydı
 *     description: Yeni bir kullanıcı hesabı oluşturur
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - firstName
 *               - lastName
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Kullanıcı email adresi
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Kullanıcı şifresi
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *                 description: Kullanıcı adı
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *                 description: Kullanıcı soyadı
 *               role:
 *                 type: string
 *                 enum: [user]
 *                 default: user
 *                 description: Kullanıcı rolü
 *     responses:
 *       201:
 *         description: Kullanıcı başarıyla oluşturuldu
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       400:
 *         description: Validation hatası
 *       409:
 *         description: Email zaten kullanımda
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    const registerData: RegisterRequest = req.body;

    // Validation
    if (!registerData.email || !registerData.password || !registerData.firstName || !registerData.lastName) {
      return ResponseUtil.validationError(res, 'Tüm alanlar gerekli');
    }

    if (registerData.password.length < 8) {
      return ResponseUtil.validationError(res, 'Şifre en az 8 karakter olmalı');
    }

    // Kullanıcı oluştur
    const user = await AuthService.register(registerData);

    ResponseUtil.success(res, 'Kullanıcı başarıyla oluşturuldu', user, 201);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('zaten kullanımda')) {
        ResponseUtil.error(res, error.message, 409, 'EMAIL_EXISTS');
      } else {
        ResponseUtil.error(res, error.message, 400, 'VALIDATION_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Kullanıcı oluşturulamadı', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Kullanıcı girişi
 *     description: Kullanıcı girişi yapar ve JWT token döner
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Kullanıcı email adresi
 *               password:
 *                 type: string
 *                 description: Kullanıcı şifresi
 *               rememberMe:
 *                 type: boolean
 *                 default: false
 *                 description: Beni hatırla
 *     responses:
 *       200:
 *         description: Giriş başarılı
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz kimlik bilgileri
 *       423:
 *         description: Hesap kilitli
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const loginData: LoginRequest = req.body;

    // Validation
    if (!loginData.email || !loginData.password) {
      return ResponseUtil.validationError(res, 'Email ve şifre gerekli');
    }

    // Giriş yap
    const loginResponse = await AuthService.login(loginData, req);

    ResponseUtil.success(res, 'Giriş başarılı', loginResponse);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('kilitli')) {
        ResponseUtil.error(res, error.message, 423, 'ACCOUNT_LOCKED');
      } else if (error.message.includes('Geçersiz email veya şifre')) {
        ResponseUtil.error(res, error.message, 401, 'INVALID_CREDENTIALS');
      } else if (error.message.includes('deaktif')) {
        ResponseUtil.error(res, error.message, 403, 'ACCOUNT_DEACTIVATED');
      } else {
        ResponseUtil.error(res, error.message, 400, 'LOGIN_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Giriş yapılamadı', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: Kullanıcı çıkışı
 *     description: Mevcut oturumu sonlandırır
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Çıkış başarılı
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.post('/logout', authenticateToken, async (req: any, res: Response) => {
  try {
    const { sessionId } = req.user;

    // Çıkış yap
    await AuthService.logout(sessionId);

    ResponseUtil.success(res, 'Çıkış başarılı', null);

  } catch (error) {
    ResponseUtil.error(res, 'Çıkış yapılamadı', 500);
  }
});

/**
 * @swagger
 * /api/v1/auth/logout-all:
 *   post:
 *     tags: [Authentication]
 *     summary: Tüm oturumlardan çıkış
 *     description: Kullanıcının tüm aktif oturumlarını sonlandırır
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Tüm oturumlar sonlandırıldı
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.post('/logout-all', authenticateToken, async (req: any, res: Response) => {
  try {
    const { userId } = req.user;

    // Tüm oturumlardan çıkış
    await AuthService.logoutAllSessions(userId);

    ResponseUtil.success(res, 'Tüm oturumlar sonlandırıldı', null);

  } catch (error) {
    ResponseUtil.error(res, 'Oturumlar sonlandırılamadı', 500);
  }
});

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     tags: [Authentication]
 *     summary: Token yenileme
 *     description: Refresh token ile yeni access token alır
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Refresh token
 *     responses:
 *       200:
 *         description: Token yenilendi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz refresh token
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return ResponseUtil.validationError(res, 'Refresh token gerekli');
    }

    // Token yenile
    const tokens = await AuthService.refreshToken(refreshToken);

    ResponseUtil.success(res, 'Token yenilendi', tokens);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('süresi dolmuş')) {
        ResponseUtil.error(res, error.message, 401, 'REFRESH_TOKEN_EXPIRED');
      } else if (error.message.includes('Geçersiz refresh token')) {
        ResponseUtil.error(res, error.message, 401, 'INVALID_REFRESH_TOKEN');
      } else {
        ResponseUtil.error(res, error.message, 400, 'REFRESH_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Token yenilenemedi', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/sessions:
 *   get:
 *     tags: [Authentication]
 *     summary: Aktif oturumları getir
 *     description: Kullanıcının aktif oturumlarını listeler
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Aktif oturumlar getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.get('/sessions', authenticateToken, async (req: any, res: Response) => {
  try {
    const { userId } = req.user;

    // Aktif oturumları getir
    const sessions = await AuthService.getUserActiveSessions(userId);

    ResponseUtil.success(res, 'Aktif oturumlar getirildi', sessions);

  } catch (error) {
    ResponseUtil.error(res, 'Oturumlar getirilemedi', 500);
  }
});

/**
 * @swagger
 * /api/v1/auth/sessions/{sessionId}:
 *   delete:
 *     tags: [Authentication]
 *     summary: Belirli oturumu sonlandır
 *     description: Belirli bir oturumu sonlandırır
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *         description: Session ID
 *     responses:
 *       200:
 *         description: Oturum sonlandırıldı
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 *       403:
 *         description: Bu oturumu sonlandırma yetkisi yok
 */
router.delete('/sessions/:sessionId', authenticateToken, async (req: any, res: Response) => {
  try {
    const { userId } = req.user;
    const { sessionId } = req.params;

    // Oturumu sonlandır
    await AuthService.terminateSession(sessionId, userId);

    ResponseUtil.success(res, 'Oturum sonlandırıldı', null);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('bulunamadı')) {
        ResponseUtil.error(res, error.message, 404, 'SESSION_NOT_FOUND');
      } else {
        ResponseUtil.error(res, error.message, 400, 'SESSION_TERMINATION_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Oturum sonlandırılamadı', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/change-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Şifre değiştir
 *     description: Kullanıcı şifresini değiştirir
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 description: Mevcut şifre
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *                 description: Yeni şifre
 *     responses:
 *       200:
 *         description: Şifre değiştirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       400:
 *         description: Validation hatası
 *       401:
 *         description: Mevcut şifre yanlış
 */
router.post('/change-password', authenticateToken, async (req: any, res: Response) => {
  try {
    const { userId } = req.user;
    const { currentPassword, newPassword } = req.body;

    // Validation
    if (!currentPassword || !newPassword) {
      return ResponseUtil.validationError(res, 'Mevcut ve yeni şifre gerekli');
    }

    if (newPassword.length < 8) {
      return ResponseUtil.validationError(res, 'Yeni şifre en az 8 karakter olmalı');
    }

    // Şifre değiştir
    await AuthService.changePassword(userId, currentPassword, newPassword);

    ResponseUtil.success(res, 'Şifre başarıyla değiştirildi', null);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('yanlış')) {
        ResponseUtil.error(res, error.message, 401, 'INVALID_CURRENT_PASSWORD');
      } else {
        ResponseUtil.error(res, error.message, 400, 'PASSWORD_CHANGE_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Şifre değiştirilemedi', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/create-admin:
 *   post:
 *     tags: [Authentication]
 *     summary: Admin kullanıcı oluştur (Development only)
 *     description: Development ortamında admin kullanıcı oluşturur
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - firstName
 *               - lastName
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *     responses:
 *       201:
 *         description: Admin kullanıcı oluşturuldu
 *       403:
 *         description: Bu işlem için yetki yok
 *       409:
 *         description: Email zaten kullanımda
 */
router.post('/create-admin', requireAdmin, async (req: Request, res: Response) => {
  try {
    const adminData: RegisterRequest = req.body;

    // Validation
    if (!adminData.email || !adminData.password || !adminData.firstName || !adminData.lastName) {
      return ResponseUtil.validationError(res, 'Tüm alanlar gerekli');
    }

    if (adminData.password.length < 8) {
      return ResponseUtil.validationError(res, 'Şifre en az 8 karakter olmalı');
    }

    // Admin kullanıcı oluştur
    const admin = await AuthService.createAdminUser(adminData);

    ResponseUtil.success(res, 'Admin kullanıcı başarıyla oluşturuldu', admin, 201);

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Production')) {
        ResponseUtil.error(res, error.message, 403, 'PRODUCTION_RESTRICTION');
      } else if (error.message.includes('zaten kullanımda')) {
        ResponseUtil.error(res, error.message, 409, 'EMAIL_EXISTS');
      } else {
        ResponseUtil.error(res, error.message, 400, 'ADMIN_CREATION_ERROR');
      }
    } else {
      ResponseUtil.error(res, 'Admin kullanıcı oluşturulamadı', 500);
    }
  }
});

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Mevcut kullanıcı bilgileri
 *     description: Giriş yapmış kullanıcının bilgilerini getirir
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Kullanıcı bilgileri getirildi
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Geçersiz token
 */
router.get('/me', authenticateToken, async (req: any, res: Response) => {
  try {
    const { userId, email, role } = req.user;

    ResponseUtil.success(res, 'Kullanıcı bilgileri getirildi', { userId, email, role });

  } catch (error) {
    ResponseUtil.error(res, 'Kullanıcı bilgileri getirilemedi', 500);
  }
});

export default router;
