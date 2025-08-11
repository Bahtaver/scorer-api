import { IUser, User, IUserMethods } from '../models/User';
import { ISession, Session, ISessionMethods } from '../models/Session';
import { JWTService, TokenPayload, TokenPair } from './jwtService';
import { DeviceService, DeviceInfo } from './deviceService';
import { Request } from 'express';
import { ResponseUtil } from '../utils/response';

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResponse {
  user: Partial<IUser>;
  tokens: TokenPair;
  session: Partial<ISession>;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: 'admin' | 'user';
}

export class AuthService {
  /**
   * Kullanıcı girişi
   */
  static async login(loginData: LoginRequest, req: Request): Promise<LoginResponse> {
    try {
      // Email ile kullanıcıyı bul (password dahil)
      const user = await User.findOne({ email: loginData.email.toLowerCase() }).select('+password') as IUser & IUserMethods;
      
      if (!user) {
        throw new Error('Geçersiz email veya şifre');
      }

      // Kullanıcı aktif mi kontrol et
      if (!user.isActive) {
        throw new Error('Hesabınız deaktif edilmiş');
      }

      // Hesap kilitli mi kontrol et
      if ((user as any).isLocked()) {
        throw new Error('Hesabınız kilitli. Lütfen daha sonra tekrar deneyin');
      }

      // Şifreyi doğrula
      const isPasswordValid = await (user as any).comparePassword(loginData.password);
      if (!isPasswordValid) {
        // Başarısız giriş denemesini artır
        await (user as any).incrementLoginAttempts();
        throw new Error('Geçersiz email veya şifre');
      }

      // Cihaz bilgilerini tespit et
      const deviceInfo = DeviceService.detectDeviceInfo(req);

      // Önceki tüm oturumları sonlandır (tek oturum mantığı)
      await (Session as any).deactivateAllUserSessions((user._id as any).toString());

      // Yeni session oluştur
      const session = await this.createUserSession(user, deviceInfo, loginData.rememberMe);

      // JWT token'ları oluştur
      const tokenPayload: TokenPayload = {
        userId: (user._id as any).toString(),
        email: user.email,
        role: user.role,
        sessionId: session.sessionId,
      };

      const tokens = JWTService.generateTokenPair(tokenPayload);

      // Login attempt'leri reset'le
      await (user as any).resetLoginAttempts();

      // Son giriş zamanını güncelle
      user.lastLoginAt = new Date();
      await user.save();

      return {
        user: user.toJSON(),
        tokens,
        session: session.toJSON(),
      };

    } catch (error) {
      throw error;
    }
  }

  /**
   * Kullanıcı kaydı
   */
  static async register(registerData: RegisterRequest): Promise<Partial<IUser>> {
    try {
      // Email zaten kullanımda mı kontrol et
      const existingUser = await User.findOne({ email: registerData.email.toLowerCase() });
      if (existingUser) {
        throw new Error('Bu email adresi zaten kullanımda');
      }

      // Varsayılan rol user (admin sadece manuel olarak atanabilir)
      const userData = {
        ...registerData,
        email: registerData.email.toLowerCase(),
        role: 'user', // ❌ Güvenlik: Admin rolü public register'da kapatıldı
      };

      // Yeni kullanıcı oluştur
      const user = new User(userData);
      await user.save();

      return user.toJSON();

    } catch (error) {
      throw error;
    }
  }

  /**
   * Kullanıcı çıkışı
   */
  static async logout(sessionId: string): Promise<boolean> {
    try {
      // Session'ı bul ve deaktif et
      const session = await (Session as any).findActiveBySessionId(sessionId);
      if (session) {
        await session.deactivate();
      }

      return true;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Tüm oturumlardan çıkış
   */
  static async logoutAllSessions(userId: string): Promise<boolean> {
    try {
      await (Session as any).deactivateAllUserSessions(userId);
      return true;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Token yenileme
   */
  static async refreshToken(refreshToken: string): Promise<TokenPair> {
    try {
      // Refresh token'ı doğrula
      const decoded = JWTService.verifyRefreshToken(refreshToken);

      // Session'ı kontrol et
      const session = await (Session as any).findActiveByRefreshToken(refreshToken);
      if (!session) {
        throw new Error('Geçersiz refresh token');
      }

      // Session süresi dolmuş mu kontrol et
      if (session.isExpired()) {
        await session.deactivate();
        throw new Error('Session süresi dolmuş');
      }

      // Kullanıcıyı bul
      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        throw new Error('Kullanıcı bulunamadı veya deaktif');
      }

      // Yeni token çifti oluştur
      const tokenPayload: TokenPayload = {
        userId: (user._id as any).toString(),
        email: user.email,
        role: user.role,
        sessionId: session.sessionId,
      };

      const tokens = JWTService.generateTokenPair(tokenPayload);

      // Session'ı güncelle
      await session.updateActivity();

      return tokens;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Session'ı doğrula
   */
  static async validateSession(sessionId: string): Promise<ISession | null> {
    try {
      const session = await (Session as any).findActiveBySessionId(sessionId);
      
      if (!session) {
        return null;
      }

      // Session süresi dolmuş mu kontrol et
      if ((session as any).isExpired()) {
        await (session as any).deactivate();
        return null;
      }

      // Session'ı aktif olarak işaretle
      await (session as any).updateActivity();

      return session;

    } catch (error) {
      return null;
    }
  }

  /**
   * Kullanıcı session'ı oluştur
   */
  private static async createUserSession(
    user: IUser, 
    deviceInfo: DeviceInfo, 
    rememberMe: boolean = false
  ): Promise<ISession> {
    try {
      const sessionId = JWTService.generateSessionId();
      const refreshToken = JWTService.generateSecureRefreshToken();
      
      // Session süresini belirle
      const expiresAt = new Date();
      if (rememberMe) {
        expiresAt.setDate(expiresAt.getDate() + 30); // 30 gün
      } else {
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 gün
      }

      const session = new Session({
        userId: user._id,
        sessionId,
        deviceInfo,
        role: user.role,
        refreshToken,
        expiresAt,
      });

      await session.save();
      return session;

    } catch (error) {
      throw new Error('Session oluşturulamadı');
    }
  }

  /**
   * Kullanıcının aktif session'larını getir
   */
  static async getUserActiveSessions(userId: string): Promise<Partial<ISession>[]> {
    try {
      const sessions = await Session.getUserActiveSessions(userId);
      return sessions.map(session => session.toJSON());

    } catch (error) {
      throw error;
    }
  }

  /**
   * Belirli bir session'ı sonlandır
   */
  static async terminateSession(sessionId: string, userId: string): Promise<boolean> {
    try {
      const session = await Session.findActiveBySessionId(sessionId);
      
      if (!session || session.userId.toString() !== userId) {
        throw new Error('Session bulunamadı');
      }

      await (session as any).deactivate();
      return true;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Expired session'ları temizle
   */
  static async cleanupExpiredSessions(): Promise<number> {
    try {
      const result = await Session.cleanupExpiredSessions();
      return result.modifiedCount || 0;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Kullanıcı şifresini değiştir
   */
  static async changePassword(
    userId: string, 
    currentPassword: string, 
    newPassword: string
  ): Promise<boolean> {
    try {
      const user = await User.findById(userId).select('+password');
      if (!user) {
        throw new Error('Kullanıcı bulunamadı');
      }

      // Mevcut şifreyi doğrula
      const isCurrentPasswordValid = await (user as any).comparePassword(currentPassword);
      if (!isCurrentPasswordValid) {
        throw new Error('Mevcut şifre yanlış');
      }

      // Yeni şifreyi set et
      user.password = newPassword;
      await user.save();

      // Tüm oturumları sonlandır (güvenlik için)
      await this.logoutAllSessions(userId);

      return true;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Admin kullanıcı oluştur (sadece development için)
   */
  static async createAdminUser(adminData: RegisterRequest): Promise<Partial<IUser>> {
    try {
      // Sadece development ortamında admin oluştur
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Production ortamında admin kullanıcı oluşturulamaz');
      }

      // Email zaten kullanımda mı kontrol et
      const existingUser = await User.findOne({ email: adminData.email.toLowerCase() });
      if (existingUser) {
        throw new Error('Bu email adresi zaten kullanımda');
      }

      const userData = {
        ...adminData,
        email: adminData.email.toLowerCase(),
        role: 'admin',
        isEmailVerified: true,
      };

      const user = new User(userData);
      await user.save();

      return user.toJSON();

    } catch (error) {
      throw error;
    }
  }
}

export default AuthService;
