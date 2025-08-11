import { Request, Response, NextFunction } from 'express';
import { JWTService, DecodedToken } from '../services/jwtService';
import { AuthService } from '../services/authService';
import { ResponseUtil } from '../utils/response';

// Request interface'ini genişlet
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: 'admin' | 'user';
    sessionId: string;
  };
}

/**
 * JWT token doğrulama middleware'i
 */
export const authenticateToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Authorization header'dan token'ı al
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      ResponseUtil.unauthorized(res, 'Access token gerekli');
      return;
    }

    // Token blacklist'te mi kontrol et
    if (JWTService.isTokenBlacklisted(token)) {
      ResponseUtil.unauthorized(res, 'Token geçersiz');
      return;
    }

    // Token'ı doğrula
    const decoded = JWTService.verifyAccessToken(token);

    // Session'ı doğrula
    const session = await AuthService.validateSession(decoded.sessionId);
    if (!session) {
      ResponseUtil.unauthorized(res, 'Session geçersiz veya süresi dolmuş');
      return;
    }

    // Kullanıcı bilgilerini request'e ekle
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      sessionId: decoded.sessionId,
    };

    next();

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Token süresi dolmuş')) {
        ResponseUtil.unauthorized(res, 'Token süresi dolmuş');
      } else if (error.message.includes('Geçersiz token')) {
        ResponseUtil.unauthorized(res, 'Geçersiz token');
      } else {
        ResponseUtil.unauthorized(res, 'Token doğrulama hatası');
      }
    } else {
      ResponseUtil.unauthorized(res, 'Authentication hatası');
    }
  }
};

/**
 * Rol kontrolü middleware'i
 */
export const requireRole = (requiredRoles: ('admin' | 'user')[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        ResponseUtil.unauthorized(res, 'Kullanıcı bilgisi bulunamadı');
        return;
      }

      if (!requiredRoles.includes(req.user.role)) {
        ResponseUtil.forbidden(res, 'Bu işlem için yetkiniz yok');
        return;
      }

      next();

    } catch (error) {
      ResponseUtil.forbidden(res, 'Yetki kontrolü hatası');
    }
  };
};

/**
 * Admin rolü gerekli middleware'i
 */
export const requireAdmin = requireRole(['admin']);

/**
 * User veya Admin rolü gerekli middleware'i
 */
export const requireUserOrAdmin = requireRole(['user', 'admin']);

/**
 * Sadece User rolü gerekli middleware'i
 */
export const requireUser = requireRole(['user']);

/**
 * Resource ownership kontrolü middleware'i
 */
export const requireOwnership = (resourceUserIdField: string = 'userId') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        ResponseUtil.unauthorized(res, 'Kullanıcı bilgisi bulunamadı');
        return;
      }

      // Admin tüm kaynaklara erişebilir
      if (req.user.role === 'admin') {
        return next();
      }

      // Resource ID'yi al
      const resourceId = req.params.id || req.body[resourceUserIdField];
      if (!resourceId) {
        ResponseUtil.badRequest(res, 'Resource ID bulunamadı');
        return;
      }

      // Kullanıcı sadece kendi kaynaklarına erişebilir
      if (resourceId !== req.user.userId) {
        ResponseUtil.forbidden(res, 'Bu kaynağa erişim yetkiniz yok');
        return;
      }

      next();

    } catch (error) {
      ResponseUtil.forbidden(res, 'Resource ownership kontrolü hatası');
    }
  };
};

/**
 * Optional authentication middleware'i (token varsa doğrula)
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      // Token yoksa anonymous olarak devam et
      return next();
    }

    // Token varsa doğrula
    if (JWTService.isTokenBlacklisted(token)) {
      return next();
    }

    try {
      const decoded = JWTService.verifyAccessToken(token);
      const session = await AuthService.validateSession(decoded.sessionId);
      
      if (session) {
        req.user = {
          userId: decoded.userId,
          email: decoded.email,
          role: decoded.role,
          sessionId: decoded.sessionId,
        };
      }
    } catch (error) {
      // Token geçersizse anonymous olarak devam et
    }

    next();

  } catch (error) {
    // Hata durumunda anonymous olarak devam et
    next();
  }
};

/**
 * Rate limiting middleware'i (auth gerektiren endpoint'ler için)
 */
export const authRateLimit = (maxRequests: number = 100, windowMs: number = 900000) => {
  const requests = new Map<string, { count: number; resetTime: number }>();

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        return next();
      }

      const key = `auth_${req.user.userId}`;
      const now = Date.now();

      // Reset time kontrolü
      if (!requests.has(key) || now > requests.get(key)!.resetTime) {
        requests.set(key, { count: 1, resetTime: now + windowMs });
        return next();
      }

      const userRequests = requests.get(key)!;
      userRequests.count++;

      if (userRequests.count > maxRequests) {
        ResponseUtil.tooManyRequests(res, 'Çok fazla istek gönderildi');
        return;
      }

      next();

    } catch (error) {
      next();
    }
  };
};

/**
 * Session activity middleware'i (her istekte session'ı aktif tut)
 */
export const updateSessionActivity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.user?.sessionId) {
      // Session'ı aktif olarak işaretle (background'da)
      setImmediate(async () => {
        try {
          await AuthService.validateSession(req.user!.sessionId);
        } catch (error) {
          // Session güncelleme hatası log'lanabilir
        }
      });
    }

    next();

  } catch (error) {
    next();
  }
};

/**
 * Token expiration warning middleware'i
 */
export const tokenExpirationWarning = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const warning = JWTService.checkTokenExpirationWarning(token, 5); // 5 dakika uyarı
      
      if (warning.isExpiringSoon && !warning.isExpired) {
        // Response header'ına uyarı ekle
        res.set('X-Token-Expires-In', warning.expiresIn.toString());
        res.set('X-Token-Expiring-Soon', 'true');
      }
    }

    next();

  } catch (error) {
    next();
  }
};
