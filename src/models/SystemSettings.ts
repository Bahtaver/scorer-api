import mongoose, { Schema, Document } from 'mongoose';

export interface ISystemSettings extends Document {
  // Tahmin yapma zamanı kuralları
  predictionTimeRules: {
    allowPredictionsAfterMatchStart: boolean; // Maç başladıktan sonra tahmin yapılabilir mi?
  };
  
  // Tahmin değiştirme kuralları
  predictionChangeRules: {
    allowUnlimitedChanges: boolean; // Sınırsız değişiklik mi?
    allowChangesAfterMatchStart: boolean; // Maç başladıktan sonra değiştirilebilir mi?
  };
  
  // Sistem genel ayarları
  systemSettings: {
    predictionPoints: {
      exactScore: number; // Tam skor tahmini puanı
      correctResult: number; // Doğru sonuç tahmini puanı (H/A/D)
      wrongPrediction: number; // Yanlış tahmin puanı
    };
    maxPredictionsPerMatch: number; // Maç başına maksimum tahmin sayısı
  };
  
  // Admin bilgileri
  updatedBy: string; // Son güncelleyen admin
  lastUpdated: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const systemSettingsSchema = new Schema<ISystemSettings>({
  predictionTimeRules: {
    allowPredictionsAfterMatchStart: { type: Boolean, default: false }
  },
  
  predictionChangeRules: {
    allowUnlimitedChanges: { type: Boolean, default: false },
    allowChangesAfterMatchStart: { type: Boolean, default: false }
  },
  
  systemSettings: {
    predictionPoints: {
      exactScore: { type: Number, default: 10, min: 0 },
      correctResult: { type: Number, default: 3, min: 0 },
      wrongPrediction: { type: Number, default: 0, min: 0 }
    },
    maxPredictionsPerMatch: { type: Number, default: 1, min: 1, max: 10 }
  },
  
  updatedBy: { type: String, required: true },
  lastUpdated: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'system_settings'
});

// Tek bir aktif ayar olmasını sağla
systemSettingsSchema.index({ isActive: 1 }, { unique: true });

// Static method to get active settings
systemSettingsSchema.statics.getActiveSettings = function() {
  return this.findOne({ isActive: true });
};

// Static method to create or update active settings
systemSettingsSchema.statics.updateActiveSettings = function(settings: Partial<ISystemSettings>, adminId: string) {
  return this.findOneAndUpdate(
    { isActive: true },
    { 
      ...settings, 
      updatedBy: adminId,
      lastUpdated: new Date()
    },
    { 
      new: true, 
      upsert: true, 
      setDefaultsOnInsert: true 
    }
  );
};

export interface ISystemSettingsModel extends mongoose.Model<ISystemSettings> {
  getActiveSettings(): mongoose.Query<ISystemSettings | null, ISystemSettings>;
  updateActiveSettings(settings: Partial<ISystemSettings>, adminId: string): Promise<ISystemSettings>;
}

export const SystemSettings = mongoose.model<ISystemSettings, ISystemSettingsModel>('SystemSettings', systemSettingsSchema);
export type SystemSettingsModel = typeof SystemSettings;
