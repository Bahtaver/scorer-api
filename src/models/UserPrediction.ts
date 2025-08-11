import mongoose, { Schema, Document } from 'mongoose';

export interface IUserPrediction extends Document {
  userId: string; // Tahmin yapan kullanıcı
  matchId: string; // Hangi maç için tahmin
  fixtureId?: string; // Fikstür ID'si (opsiyonel)
  
  // Tahmin detayları
  homeScore: number; // Ev sahibi takım skoru tahmini
  awayScore: number; // Deplasman takım skoru tahmini
  
  // Tahmin sonucu (H/A/D)
  predictedResult: 'H' | 'A' | 'D'; // H: Ev sahibi kazanır, A: Deplasman kazanır, D: Beraberlik
  
  // Tahmin durumu
  status: 'active' | 'changed' | 'cancelled'; // Aktif, değiştirildi, iptal edildi
  
  // Değişiklik bilgileri
  changeCount: number; // Kaç kez değiştirildi
  lastChangedAt?: Date; // Son değişiklik tarihi
  
  // Puan bilgileri (maç sonrası hesaplanacak)
  points?: number; // Bu tahmin için kazanılan puan
  pointsBreakdown?: {
    exactScore: number; // Tam skor puanı
    correctResult: number; // Doğru sonuç puanı
    total: number; // Toplam puan
  };
  
  // Zaman bilgileri
  predictedAt: Date; // Tahmin yapıldığı tarih
  lastUpdated: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userPredictionSchema = new Schema<IUserPrediction>({
  userId: { type: String, required: true, index: true },
  matchId: { type: String, required: true, index: true },
  fixtureId: { type: String, index: true },
  
  // Tahmin detayları
  homeScore: { type: Number, required: true, min: 0, max: 99 },
  awayScore: { type: Number, required: true, min: 0, max: 99 },
  
  // Tahmin sonucu
  predictedResult: { 
    type: String, 
    required: true, 
    enum: ['H', 'A', 'D'],
    index: true
  },
  
  // Tahmin durumu
  status: { 
    type: String, 
    required: true, 
    enum: ['active', 'changed', 'cancelled'],
    default: 'active',
    index: true
  },
  
  // Değişiklik bilgileri
  changeCount: { type: Number, default: 0, min: 0 },
  lastChangedAt: { type: Date },
  
  // Puan bilgileri
  points: { type: Number, min: 0 },
  pointsBreakdown: {
    exactScore: { type: Number, default: 0, min: 0 },
    correctResult: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 }
  },
  
  // Zaman bilgileri
  predictedAt: { type: Date, default: Date.now },
  lastUpdated: { type: Date, default: Date.now },
  isDeleted: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'user_predictions'
});

// Compound indexes for efficient queries
userPredictionSchema.index({ userId: 1, matchId: 1 }, { unique: true }); // Bir kullanıcı bir maç için sadece bir tahmin
userPredictionSchema.index({ matchId: 1, status: 1 });
userPredictionSchema.index({ userId: 1, status: 1 });
userPredictionSchema.index({ predictedAt: 1 });
userPredictionSchema.index({ lastUpdated: 1 });

// Virtual for total goals prediction
userPredictionSchema.virtual('totalGoals').get(function() {
  return this.homeScore + this.awayScore;
});

// Virtual for goal difference
userPredictionSchema.virtual('goalDifference').get(function() {
  return this.homeScore - this.awayScore;
});

// Static method to find user predictions
userPredictionSchema.statics.findByUser = function(userId: string, options: any = {}) {
  const filter: any = { userId, isDeleted: false };
  
  if (options.status) filter.status = options.status;
  if (options.matchId) filter.matchId = options.matchId;
  
  return this.find(filter)
    .sort({ predictedAt: -1 })
    .limit(options.limit || 100);
};

// Static method to find match predictions
userPredictionSchema.statics.findByMatch = function(matchId: string, options: any = {}) {
  const filter: any = { matchId, isDeleted: false };
  
  if (options.status) filter.status = options.status;
  
  return this.find(filter)
    .sort({ predictedAt: 1 })
    .limit(options.limit || 1000);
};

// Static method to find active predictions
userPredictionSchema.statics.findActivePredictions = function(userId?: string) {
  const filter: any = { status: 'active', isDeleted: false };
  
  if (userId) filter.userId = userId;
  
  return this.find(filter).sort({ predictedAt: -1 });
};

// Static method to check if user can predict for match
userPredictionSchema.statics.canUserPredict = function(userId: string, matchId: string) {
  // Önce _id ile ara, sonra tffId ile ara
  let prediction = this.findOne({ userId, matchId, isDeleted: false });
  
  // Eğer bulunamazsa ve matchId tffId formatındaysa, fixtureId ile de ara
  if (!prediction && matchId.match(/^[0-9a-fA-F]{24}$/) === false) {
    prediction = this.findOne({ userId, fixtureId: matchId, isDeleted: false });
  }
  
  return prediction;
};

// Instance method to update prediction
userPredictionSchema.methods.updatePrediction = function(homeScore: number, awayScore: number) {
  this.homeScore = homeScore;
  this.awayScore = awayScore;
  this.predictedResult = this.calculatePredictedResult();
  this.changeCount += 1;
  this.lastChangedAt = new Date();
  this.status = 'changed';
  this.lastUpdated = new Date();
  
  return this.save();
};

// Instance method to calculate predicted result
userPredictionSchema.methods.calculatePredictedResult = function(): 'H' | 'A' | 'D' {
  if (this.homeScore > this.awayScore) return 'H';
  if (this.homeScore < this.awayScore) return 'A';
  return 'D';
};

// Instance method to calculate points (maç sonrası çağrılacak)
userPredictionSchema.methods.calculatePoints = function(actualHomeScore: number, actualAwayScore: number, systemSettings: any) {
  const actualResult = actualHomeScore > actualAwayScore ? 'H' : actualHomeScore < actualAwayScore ? 'A' : 'D';
  
  let exactScorePoints = 0;
  let correctResultPoints = 0;
  
  // Tam skor kontrolü
  if (this.homeScore === actualHomeScore && this.awayScore === actualAwayScore) {
    exactScorePoints = systemSettings.systemSettings.predictionPoints.exactScore;
  }
  
  // Sonuç kontrolü
  if (this.predictedResult === actualResult) {
    correctResultPoints = systemSettings.systemSettings.predictionPoints.correctResult;
  }
  
  const totalPoints = exactScorePoints + correctResultPoints;
  
  this.points = totalPoints;
  this.pointsBreakdown = {
    exactScore: exactScorePoints,
    correctResult: correctResultPoints,
    total: totalPoints
  };
  
  return this.save();
};

export interface IUserPredictionModel extends mongoose.Model<IUserPrediction> {
  findByUser(userId: string, options?: any): mongoose.Query<IUserPrediction[], IUserPrediction>;
  findByMatch(matchId: string, options?: any): mongoose.Query<IUserPrediction[], IUserPrediction>;
  findActivePredictions(userId?: string): mongoose.Query<IUserPrediction[], IUserPrediction>;
  canUserPredict(userId: string, matchId: string): mongoose.Query<IUserPrediction | null, IUserPrediction>;
}

export interface IUserPredictionMethods {
  updatePrediction(homeScore: number, awayScore: number): Promise<IUserPrediction>;
  calculatePredictedResult(): 'H' | 'A' | 'D';
  calculatePoints(actualHomeScore: number, actualAwayScore: number, systemSettings: any): Promise<IUserPrediction>;
}

export const UserPrediction = mongoose.model<IUserPrediction, IUserPredictionModel>('UserPrediction', userPredictionSchema);
export type UserPredictionModel = typeof UserPrediction;
