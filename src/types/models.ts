import { Document, Schema } from 'mongoose';

// Temel model interface'i
export interface BaseModel extends Document {
  createdAt: Date;
  updatedAt: Date;
}

// Temel model schema options
export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    transform: (doc: any, ret: any) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
  toObject: {
    transform: (doc: any, ret: any) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
};

// Pagination için interface
export interface PaginationOptions {
  page?: number;
  limit?: number;
  sort?: { [key: string]: 1 | -1 };
  filter?: { [key: string]: any };
}

// Pagination sonucu için interface
export interface PaginationResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Database işlemleri için base interface
export interface BaseRepository<T> {
  create(data: Partial<T>): Promise<T>;
  findById(id: string): Promise<T | null>;
  findOne(filter: Partial<T>): Promise<T | null>;
  findAll(options?: PaginationOptions): Promise<PaginationResult<T>>;
  update(id: string, data: Partial<T>): Promise<T | null>;
  delete(id: string): Promise<boolean>;
  count(filter?: Partial<T>): Promise<number>;
}

// Model schema builder için utility
export class SchemaBuilder {
  static createBaseSchema<T extends BaseModel>(): Schema<T> {
    return new Schema<T>({}, baseSchemaOptions);
  }

  static addCommonFields<T extends BaseModel>(schema: any): Schema<T> {
    schema.add({
      isActive: {
        type: Boolean,
        default: true,
        index: true,
      },
      isDeleted: {
        type: Boolean,
        default: false,
        index: true,
      },
    });

    return schema;
  }
}
