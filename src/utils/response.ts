import { Response } from 'express';
import { ApiResponse, PaginatedResponse } from '../types';

export class ResponseUtil {
  /**
   * Başarılı response gönder
   */
  static success<T>(
    res: Response,
    message: string = 'İşlem başarılı',
    data?: T,
    statusCode: number = 200
  ): void {
    const response: ApiResponse<T> = {
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    };

    res.status(statusCode).json(response);
  }

  /**
   * Hata response'u gönder
   */
  static error(
    res: Response,
    message: string = 'Bir hata oluştu',
    statusCode: number = 500,
    error?: string
  ): void {
    const response: ApiResponse = {
      success: false,
      message,
      error,
      timestamp: new Date().toISOString(),
    };

    res.status(statusCode).json(response);
  }

  /**
   * Sayfalanmış response gönder
   */
  static paginated<T>(
    res: Response,
    data: T[],
    page: number,
    limit: number,
    total: number,
    message: string = 'Veriler başarıyla getirildi'
  ): void {
    const totalPages = Math.ceil(total / limit);
    
    const response: PaginatedResponse<T> = {
      success: true,
      message,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }

  /**
   * Validation hatası response'u gönder
   */
  static validationError(
    res: Response,
    message: string = 'Validation hatası',
    errors?: any
  ): void {
    const response: ApiResponse = {
      success: false,
      message,
      error: 'VALIDATION_ERROR',
      data: errors,
      timestamp: new Date().toISOString(),
    };

    res.status(400).json(response);
  }

  /**
   * Not found response'u gönder
   */
  static notFound(
    res: Response,
    message: string = 'Kayıt bulunamadı'
  ): void {
    this.error(res, message, 404, 'NOT_FOUND');
  }

  /**
   * Unauthorized response'u gönder
   */
  static unauthorized(
    res: Response,
    message: string = 'Yetkisiz erişim'
  ): void {
    this.error(res, message, 401, 'UNAUTHORIZED');
  }

  /**
   * Forbidden response'u gönder
   */
  static forbidden(
    res: Response,
    message: string = 'Erişim reddedildi'
  ): void {
    this.error(res, message, 403, 'FORBIDDEN');
  }

  /**
   * Bad Request response'u gönder
   */
  static badRequest(
    res: Response,
    message: string = 'Geçersiz istek'
  ): void {
    this.error(res, message, 400, 'BAD_REQUEST');
  }

  /**
   * Too Many Requests response'u gönder
   */
  static tooManyRequests(
    res: Response,
    message: string = 'Çok fazla istek gönderildi'
  ): void {
    this.error(res, message, 429, 'TOO_MANY_REQUESTS');
  }
}
