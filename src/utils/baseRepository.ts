import { Model, Document, FilterQuery, UpdateQuery, QueryOptions } from 'mongoose';
import { BaseModel, BaseRepository, PaginationOptions, PaginationResult } from '../types/models';

export abstract class BaseRepositoryImpl<T extends BaseModel> implements BaseRepository<T> {
  protected model: Model<T>;

  constructor(model: Model<T>) {
    this.model = model;
  }

  /**
   * Yeni kayıt oluştur
   */
  async create(data: Partial<T>): Promise<T> {
    try {
      const document = new this.model(data);
      return await document.save();
    } catch (error) {
      throw new Error(`Kayıt oluşturma hatası: ${error}`);
    }
  }

  /**
   * ID ile kayıt bul
   */
  async findById(id: string): Promise<T | null> {
    try {
      return await this.model.findById(id).exec();
    } catch (error) {
      throw new Error(`ID ile arama hatası: ${error}`);
    }
  }

  /**
   * Filtre ile tek kayıt bul
   */
  async findOne(filter: Partial<T>): Promise<T | null> {
    try {
      return await this.model.findOne(filter as FilterQuery<T>).exec();
    } catch (error) {
      throw new Error(`Filtre ile arama hatası: ${error}`);
    }
  }

  /**
   * Tüm kayıtları getir (pagination ile)
   */
  async findAll(options: PaginationOptions = {}): Promise<PaginationResult<T>> {
    try {
      const {
        page = 1,
        limit = 10,
        sort = { createdAt: -1 },
        filter = {},
      } = options;

      const skip = (page - 1) * limit;

      // Filtreleme
      const queryFilter: any = {
        ...filter,
        isDeleted: { $ne: true }, // Silinmemiş kayıtları getir
      };

      // Toplam kayıt sayısı
      const total = await this.model.countDocuments(queryFilter);

      // Kayıtları getir
      const data = await this.model
        .find(queryFilter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec();

      const totalPages = Math.ceil(total / limit);

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      throw new Error(`Kayıtları getirme hatası: ${error}`);
    }
  }

  /**
   * Kayıt güncelle
   */
  async update(id: string, data: Partial<T>): Promise<T | null> {
    try {
      const updateData: UpdateQuery<T> = {
        ...data,
        updatedAt: new Date(),
      };

      return await this.model
        .findByIdAndUpdate(
          id,
          updateData,
          { new: true, runValidators: true } as QueryOptions
        )
        .exec();
    } catch (error) {
      throw new Error(`Güncelleme hatası: ${error}`);
    }
  }

  /**
   * Kayıt sil (soft delete)
   */
  async delete(id: string): Promise<boolean> {
    try {
      const result = await this.model
        .findByIdAndUpdate(
          id,
          { isDeleted: true, updatedAt: new Date() } as UpdateQuery<T>,
          { new: true }
        )
        .exec();

      return !!result;
    } catch (error) {
      throw new Error(`Silme hatası: ${error}`);
    }
  }

  /**
   * Kayıt sayısını getir
   */
  async count(filter: Partial<T> = {}): Promise<number> {
    try {
      const queryFilter: any = {
        ...filter,
        isDeleted: { $ne: true },
      };

      return await this.model.countDocuments(queryFilter);
    } catch (error) {
      throw new Error(`Sayım hatası: ${error}`);
    }
  }

  /**
   * Filtre ile arama yap
   */
  async findByFilter(filter: FilterQuery<T>, options: PaginationOptions = {}): Promise<PaginationResult<T>> {
    try {
      const {
        page = 1,
        limit = 10,
        sort = { createdAt: -1 },
      } = options;

      const skip = (page - 1) * limit;

      // Filtreleme
      const queryFilter: any = {
        ...filter,
        isDeleted: { $ne: true },
      };

      // Toplam kayıt sayısı
      const total = await this.model.countDocuments(queryFilter);

      // Kayıtları getir
      const data = await this.model
        .find(queryFilter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec();

      const totalPages = Math.ceil(total / limit);

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      throw new Error(`Filtre ile arama hatası: ${error}`);
    }
  }

  /**
   * Bulk update işlemi
   */
  async bulkUpdate(filter: FilterQuery<T>, updateData: UpdateQuery<T>): Promise<number> {
    try {
      const result = await this.model.updateMany(
        filter,
        { ...updateData, updatedAt: new Date() },
        { runValidators: true }
      );

      return result.modifiedCount;
    } catch (error) {
      throw new Error(`Toplu güncelleme hatası: ${error}`);
    }
  }

  /**
   * Bulk delete işlemi (soft delete)
   */
  async bulkDelete(filter: FilterQuery<T>): Promise<number> {
    try {
      const result = await this.model.updateMany(
        filter,
        { isDeleted: true, updatedAt: new Date() },
        { runValidators: true }
      );

      return result.modifiedCount;
    } catch (error) {
      throw new Error(`Toplu silme hatası: ${error}`);
    }
  }
}
