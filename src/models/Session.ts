import mongoose, { Schema, Document } from 'mongoose';
import { BaseModel, baseSchemaOptions, SchemaBuilder } from '../types/models';

export interface ISession extends BaseModel {
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  deviceInfo: {
    userAgent: string;
    deviceType: 'mobile' | 'desktop' | 'tablet';
    browser: string;
    os: string;
    ipAddress: string;
  };
  role: 'admin' | 'user';
  isActive: boolean;
  lastActivity: Date;
  expiresAt: Date;
  refreshToken: string;
  loginAt: Date;
  logoutAt?: Date;
  forceLogout: boolean;
  metadata: {
    country?: string;
    city?: string;
    timezone?: string;
    language?: string;
  };
}

export interface ISessionMethods {
  isExpired(): boolean;
  isInactive(inactiveMinutes: number): boolean;
  updateActivity(): Promise<void>;
  deactivate(): Promise<void>;
}

export interface SessionModel extends mongoose.Model<ISession> {
  findActiveByUserId(userId: string): Promise<ISession | null>;
  findActiveBySessionId(sessionId: string): Promise<ISession | null>;
  findActiveByRefreshToken(refreshToken: string): Promise<ISession | null>;
  deactivateAllUserSessions(userId: string): Promise<any>;
  cleanupExpiredSessions(): Promise<any>;
  getUserActiveSessions(userId: string): Promise<ISession[]>;
}

// Session Schema
const sessionSchema = new Schema<ISession, SessionModel>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Kullanıcı ID gerekli'],
    index: true,
  },
  sessionId: {
    type: String,
    required: [true, 'Session ID gerekli'],
    unique: true,
    index: true,
  },
  deviceInfo: {
    userAgent: {
      type: String,
      required: [true, 'User agent gerekli'],
    },
    deviceType: {
      type: String,
      enum: ['mobile', 'desktop', 'tablet'],
      required: [true, 'Cihaz tipi gerekli'],
    },
    browser: {
      type: String,
      required: [true, 'Browser bilgisi gerekli'],
    },
    os: {
      type: String,
      required: [true, 'İşletim sistemi gerekli'],
    },
    ipAddress: {
      type: String,
      required: [true, 'IP adresi gerekli'],
    },
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    required: [true, 'Rol gerekli'],
    index: true,
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  lastActivity: {
    type: Date,
    default: Date.now,
    index: true,
  },
  expiresAt: {
    type: Date,
    required: [true, 'Bitiş tarihi gerekli'],
    index: true,
  },
  refreshToken: {
    type: String,
    required: [true, 'Refresh token gerekli'],
    unique: true,
    index: true,
  },
  loginAt: {
    type: Date,
    default: Date.now,
  },
  logoutAt: {
    type: Date,
    default: null,
  },
  forceLogout: {
    type: Boolean,
    default: false,
  },
  metadata: {
    country: {
      type: String,
      default: null,
    },
    city: {
      type: String,
      default: null,
    },
    timezone: {
      type: String,
      default: null,
    },
    language: {
      type: String,
      default: null,
    },
  },
}, {
  ...baseSchemaOptions,
  timestamps: true,
});

// Common fields ekle
SchemaBuilder.addCommonFields(sessionSchema);

// Indexes
sessionSchema.index({ 'deviceInfo.ipAddress': 1 });

// Virtual fields
  // isExpired virtual field kaldırıldı, sadece method olarak kullanılacak

  // isInactive virtual field kaldırıldı, sadece method olarak kullanılacak

// Instance methods
sessionSchema.methods.isExpired = function(): boolean {
  return new Date() > this.expiresAt;
};

sessionSchema.methods.isInactive = function(inactiveMinutes: number = 30): boolean {
  const lastActivity = new Date(this.lastActivity);
  const now = new Date();
  const diffInMinutes = (now.getTime() - lastActivity.getTime()) / (1000 * 60);
  return diffInMinutes > inactiveMinutes;
};

sessionSchema.methods.updateActivity = async function(): Promise<void> {
  this.lastActivity = new Date();
  await this.save();
};

sessionSchema.methods.deactivate = async function(): Promise<void> {
  this.isActive = false;
  this.logoutAt = new Date();
  await this.save();
};

// Static methods
sessionSchema.statics.findActiveByUserId = function(userId: string) {
  return this.findOne({ 
    userId, 
    isActive: true, 
    isDeleted: false,
    expiresAt: { $gt: new Date() }
  });
};

sessionSchema.statics.findActiveBySessionId = function(sessionId: string) {
  return this.findOne({ 
    sessionId, 
    isActive: true, 
    isDeleted: false,
    expiresAt: { $gt: new Date() }
  });
};

sessionSchema.statics.findActiveByRefreshToken = function(refreshToken: string) {
  return this.findOne({ 
    refreshToken, 
    isActive: true, 
    isDeleted: false,
    expiresAt: { $gt: new Date() }
  });
};

sessionSchema.statics.deactivateAllUserSessions = function(userId: string) {
  return this.updateMany(
    { userId, isActive: true, isDeleted: false },
    { 
      isActive: false, 
      logoutAt: new Date(),
      forceLogout: true 
    }
  );
};

sessionSchema.statics.cleanupExpiredSessions = function() {
  return this.updateMany(
    { 
      expiresAt: { $lt: new Date() },
      isActive: true 
    },
    { 
      isActive: false,
      logoutAt: new Date() 
    }
  );
};

sessionSchema.statics.getUserActiveSessions = function(userId: string) {
  return this.find({ 
    userId, 
    isActive: true, 
    isDeleted: false,
    expiresAt: { $gt: new Date() }
  }).sort({ lastActivity: -1 });
};

// Middleware
sessionSchema.pre('save', function(next) {
  // Session aktifse lastActivity güncelle
  if (this.isActive && this.isModified('lastActivity')) {
    this.lastActivity = new Date();
  }
  next();
});

// JSON serialization
sessionSchema.methods.toJSON = function() {
  const session = this.toObject();
  delete session.refreshToken;
  return session;
};

export const Session = mongoose.model<ISession, SessionModel>('Session', sessionSchema);
export default Session;
