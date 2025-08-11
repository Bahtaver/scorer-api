import { Request, Response, NextFunction } from 'express';
import { AppError } from '../types';
import { ResponseUtil } from '../utils/response';

export class ErrorHandler {
  /**
   * Global hata yakalama middleware'i
   */
  static handle(
    error: Error | AppError,
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    console.error('Error:', error);

    // AppError tipinde ise
    if (this.isAppError(error)) {
      ResponseUtil.error(
        res,
        error.message,
        error.statusCode,
        error.name
      );
      return;
    }

    // Validation hatası
    if (error.name === 'ValidationError') {
      ResponseUtil.validationError(res, 'Validation hatası', error.message);
      return;
    }

    // Cast hatası (MongoDB ObjectId)
    if (error.name === 'CastError') {
      ResponseUtil.error(res, 'Geçersiz ID formatı', 400, 'INVALID_ID');
      return;
    }

    // Duplicate key hatası
    if (error.name === 'MongoError' && (error as any).code === 11000) {
      ResponseUtil.error(res, 'Bu kayıt zaten mevcut', 409, 'DUPLICATE_KEY');
      return;
    }

    // JWT hatası
    if (error.name === 'JsonWebTokenError') {
      ResponseUtil.unauthorized(res, 'Geçersiz token');
      return;
    }

    if (error.name === 'TokenExpiredError') {
      ResponseUtil.unauthorized(res, 'Token süresi dolmuş');
      return;
    }

    // Genel hata
    ResponseUtil.error(res, 'Sunucu hatası', 500, 'INTERNAL_ERROR');
  }

  /**
   * 404 hatası için middleware
   */
  static notFound(req: Request, res: Response, next: NextFunction): void {
    ResponseUtil.notFound(res, `${req.originalUrl} bulunamadı`);
  }

  /**
   * Async hataları yakalamak için wrapper
   */
  static asyncHandler(fn: Function) {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * AppError tipinde olup olmadığını kontrol et
   */
  private static isAppError(error: any): error is AppError {
    return error && typeof error.statusCode === 'number';
  }
}
