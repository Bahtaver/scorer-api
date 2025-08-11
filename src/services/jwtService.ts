import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';
import { IUser } from '../models/User';

export interface TokenPayload {
  userId: string;
  email: string;
  role: 'admin' | 'user';
  sessionId: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface DecodedToken {
  userId: string;
  email: string;
  role: 'admin' | 'user';
  sessionId: string;
  iat: number;
  exp: number;
}

export class JWTService {
  private static readonly ACCESS_TOKEN_EXPIRES_IN = '15m'; // 15 dakika
  private static readonly REFRESH_TOKEN_EXPIRES_IN = '7d'; // 7 gün
  private static readonly ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60; // 15 dakika

  /**
   * Access token oluştur
   */
  static generateAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: this.ACCESS_TOKEN_EXPIRES_IN,
      issuer: 'scorrer-api',
      audience: 'scorrer-users',
    });
  }

  /**
   * Refresh token oluştur
   */
  static generateRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: this.REFRESH_TOKEN_EXPIRES_IN,
      issuer: 'scorrer-api',
      audience: 'scorrer-users',
    });
  }

  /**
   * Token çifti oluştur
   */
  static generateTokenPair(payload: TokenPayload): TokenPair {
    const accessToken = this.generateAccessToken(payload);
    const refreshToken = this.generateRefreshToken(payload);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    };
  }

  /**
   * Access token doğrula
   */
  static verifyAccessToken(token: string): DecodedToken {
    try {
      const decoded = jwt.verify(token, config.jwt.secret, {
        issuer: 'scorrer-api',
        audience: 'scorrer-users',
      }) as DecodedToken;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Token süresi dolmuş');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Geçersiz token');
      } else if (error instanceof jwt.NotBeforeError) {
        throw new Error('Token henüz aktif değil');
      } else {
        throw new Error('Token doğrulama hatası');
      }
    }
  }

  /**
   * Refresh token doğrula
   */
  static verifyRefreshToken(token: string): DecodedToken {
    try {
      const decoded = jwt.verify(token, config.jwt.secret, {
        issuer: 'scorrer-api',
        audience: 'scorrer-users',
      }) as DecodedToken;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token süresi dolmuş');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Geçersiz refresh token');
      } else {
        throw new Error('Refresh token doğrulama hatası');
      }
    }
  }

  /**
   * Token'dan payload çıkar
   */
  static decodeToken(token: string): DecodedToken | null {
    try {
      return jwt.decode(token) as DecodedToken;
    } catch (error) {
      return null;
    }
  }

  /**
   * Token süresini kontrol et
   */
  static isTokenExpired(token: string): boolean {
    try {
      const decoded = jwt.decode(token) as DecodedToken;
      if (!decoded || !decoded.exp) return true;

      const currentTime = Math.floor(Date.now() / 1000);
      return decoded.exp < currentTime;
    } catch (error) {
      return true;
    }
  }

  /**
   * Token süresini hesapla
   */
  static getTokenExpirationTime(token: string): Date | null {
    try {
      const decoded = jwt.decode(token) as DecodedToken;
      if (!decoded || !decoded.exp) return null;

      return new Date(decoded.exp * 1000);
    } catch (error) {
      return null;
    }
  }

  /**
   * Random session ID oluştur
   */
  static generateSessionId(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Random refresh token oluştur
   */
  static generateSecureRefreshToken(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  /**
   * Token payload'ından user bilgilerini çıkar
   */
  static extractUserFromToken(token: string): TokenPayload {
    const decoded = this.verifyAccessToken(token);
    
    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      sessionId: decoded.sessionId,
    };
  }

  /**
   * Token'ın süresini kontrol et ve uyarı ver
   */
  static checkTokenExpirationWarning(token: string, warningMinutes: number = 5): {
    isExpired: boolean;
    isExpiringSoon: boolean;
    expiresIn: number;
  } {
    try {
      const decoded = jwt.decode(token) as DecodedToken;
      if (!decoded || !decoded.exp) {
        return { isExpired: true, isExpiringSoon: false, expiresIn: 0 };
      }

      const currentTime = Math.floor(Date.now() / 1000);
      const expiresIn = decoded.exp - currentTime;
      const isExpired = expiresIn <= 0;
      const isExpiringSoon = expiresIn <= (warningMinutes * 60);

      return { isExpired, isExpiringSoon, expiresIn };
    } catch (error) {
      return { isExpired: true, isExpiringSoon: false, expiresIn: 0 };
    }
  }

  /**
   * Token'ları blacklist'e ekle (logout için)
   */
  static blacklistToken(token: string): void {
    // Burada Redis veya başka bir cache sistemi kullanılabilir
    // Şimdilik basit bir in-memory blacklist
    if (!this.tokenBlacklist) {
      this.tokenBlacklist = new Set();
    }
    this.tokenBlacklist.add(token);
  }

  /**
   * Token blacklist'te mi kontrol et
   */
  static isTokenBlacklisted(token: string): boolean {
    if (!this.tokenBlacklist) {
      return false;
    }
    return this.tokenBlacklist.has(token);
  }

  /**
   * Blacklist'i temizle (expired token'ları kaldır)
   */
  static cleanupBlacklist(): void {
    if (this.tokenBlacklist) {
      this.tokenBlacklist.clear();
    }
  }

  private static tokenBlacklist: Set<string> | null = null;
}

export default JWTService;
