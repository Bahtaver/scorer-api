import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { BaseModel, baseSchemaOptions, SchemaBuilder } from '../types/models';

export interface IUser extends BaseModel {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'user';
  isActive: boolean;
  isEmailVerified: boolean;
  lastLoginAt?: Date;
  loginAttempts: number;
  lockUntil?: Date;
  profilePicture?: string;
  phoneNumber?: string;
  dateOfBirth?: Date;
  preferences: {
    language: string;
    timezone: string;
    notifications: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
  };
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
  isLocked(): boolean;
  incrementLoginAttempts(): Promise<void>;
  resetLoginAttempts(): Promise<void>;
}

export interface UserModel extends mongoose.Model<IUser> {
  findByEmail(email: string): Promise<IUser | null>;
  findActiveUsers(): Promise<IUser[]>;
  findByRole(role: string): Promise<IUser[]>;
}

// User Schema
const userSchema = new Schema<IUser, UserModel>({
  email: {
    type: String,
    required: [true, 'Email adresi gerekli'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Geçerli bir email adresi girin'],
    index: true,
  },
  password: {
    type: String,
    required: [true, 'Şifre gerekli'],
    minlength: [8, 'Şifre en az 8 karakter olmalı'],
    select: false, // Password'ü varsayılan olarak getirme
  },
  firstName: {
    type: String,
    required: [true, 'Ad gerekli'],
    trim: true,
    maxlength: [50, 'Ad en fazla 50 karakter olabilir'],
  },
  lastName: {
    type: String,
    required: [true, 'Soyad gerekli'],
    trim: true,
    maxlength: [50, 'Soyad en fazla 50 karakter olabilir'],
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    default: 'user',
    required: true,
    index: true,
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
    index: true,
  },
  lastLoginAt: {
    type: Date,
    default: null,
  },
  loginAttempts: {
    type: Number,
    default: 0,
  },
  lockUntil: {
    type: Date,
    default: null,
  },
  profilePicture: {
    type: String,
    default: null,
  },
  phoneNumber: {
    type: String,
    trim: true,
    match: [/^[\+]?[1-9][\d]{0,15}$/, 'Geçerli bir telefon numarası girin'],
  },
  dateOfBirth: {
    type: Date,
    validate: {
      validator: function(value: Date) {
        return !value || value < new Date();
      },
      message: 'Doğum tarihi gelecekte olamaz',
    },
  },
  preferences: {
    language: {
      type: String,
      default: 'tr',
      enum: ['tr', 'en'],
    },
    timezone: {
      type: String,
      default: 'Europe/Istanbul',
    },
    notifications: {
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: true,
      },
      sms: {
        type: Boolean,
        default: false,
      },
    },
  },
}, {
  ...baseSchemaOptions,
  timestamps: true,
});

// Common fields ekle
SchemaBuilder.addCommonFields(userSchema);

// Indexes
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ createdAt: -1 });

// Virtual fields
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

  // isLocked virtual field kaldırıldı, sadece method olarak kullanılacak

// Password hash middleware
userSchema.pre('save', async function(next) {
  // Sadece password değiştiyse hash'le
  if (!this.isModified('password')) return next();

  try {
    // Salt oluştur
    const salt = await bcrypt.genSalt(12);
    // Password'ü hash'le
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Password karşılaştırma metodu
userSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password karşılaştırma hatası');
  }
};

// Login attempt kontrolü
userSchema.methods.isLocked = function(): boolean {
  return !!(this.lockUntil && this.lockUntil > new Date());
};

// Login attempt artırma
userSchema.methods.incrementLoginAttempts = async function(): Promise<void> {
  // Lock süresi dolmuşsa reset'le
  if (this.lockUntil && this.lockUntil < new Date()) {
    await this.updateOne({
      $unset: { lockUntil: 1 },
      $set: { loginAttempts: 1 }
    });
    return;
  }

        const updates: any = { $inc: { loginAttempts: 1 } };
      
      // 5 başarısız denemeden sonra 2 saat kilitle
      if (this.loginAttempts + 1 >= 5 && !this.isLocked()) {
        updates.$set = { lockUntil: new Date(Date.now() + 2 * 60 * 60 * 1000) };
      }

  await this.updateOne(updates);
};

// Login attempt reset
userSchema.methods.resetLoginAttempts = async function(): Promise<void> {
  await this.updateOne({
    $unset: { loginAttempts: 1, lockUntil: 1 },
    $set: { lastLoginAt: new Date() }
  });
};

// JSON serialization
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.loginAttempts;
  delete user.lockUntil;
  return user;
};

// Static methods
userSchema.statics.findByEmail = function(email: string) {
  return this.findOne({ email: email.toLowerCase() });
};

userSchema.statics.findActiveUsers = function() {
  return this.find({ isActive: true, isDeleted: false });
};

userSchema.statics.findByRole = function(role: string) {
  return this.find({ role, isActive: true, isDeleted: false });
};

export const User = mongoose.model<IUser, UserModel>('User', userSchema);
export default User;
