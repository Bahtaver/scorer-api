import mongoose, { Schema, Document } from 'mongoose';

export interface IFixture extends Document {
  tffId: string; // TFF'deki benzersiz ID
  week: number; // Hafta numarası (1-34)
  homeTeam: string;
  awayTeam: string;
  matchDate: Date;
  matchTime: string;
  status: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
  competition: string; // Lig adı
  season: string; // Sezon
  venue?: string; // Stadyum
  homeScore?: number;
  awayScore?: number;
  macId?: string; // TFF maç ID'si
  lastUpdated: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const fixtureSchema = new Schema<IFixture>({
  tffId: { type: String, required: true, unique: true, index: true },
  week: { type: Number, required: true, index: true },
  homeTeam: { type: String, required: true, index: true },
  awayTeam: { type: String, required: true, index: true },
  matchDate: { type: Date, required: true, index: true },
  matchTime: { type: String, required: true },
  status: { 
    type: String, 
    required: true, 
    enum: ['scheduled', 'live', 'finished', 'postponed', 'cancelled'],
    default: 'scheduled',
    index: true
  },
  competition: { type: String, required: true, index: true },
  season: { type: String, required: true, index: true },
  venue: { type: String },
  homeScore: { type: Number, min: 0 },
  awayScore: { type: Number, min: 0 },
  macId: { type: String },
  lastUpdated: { type: Date, default: Date.now },
  isDeleted: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'fixtures'
});

// Compound indexes for efficient queries
fixtureSchema.index({ competition: 1, season: 1, week: 1 });
fixtureSchema.index({ homeTeam: 1, awayTeam: 1, matchDate: 1 });
fixtureSchema.index({ status: 1, matchDate: 1 });
fixtureSchema.index({ lastUpdated: 1 });

// Virtual for full time result
fixtureSchema.virtual('fullTimeResult').get(function() {
  if (this.homeScore !== undefined && this.awayScore !== undefined) {
    if (this.homeScore > this.awayScore) return 'H';
    if (this.homeScore < this.awayScore) return 'A';
    return 'D';
  }
  return null;
});

// Virtual for total goals
fixtureSchema.virtual('totalGoals').get(function() {
  if (this.homeScore !== undefined && this.awayScore !== undefined) {
    return this.homeScore + this.awayScore;
  }
  return null;
});

// Static method to find fixtures by week
fixtureSchema.statics.findByWeek = function(week: number) {
  return this.find({ week, isDeleted: false }).sort({ matchDate: 1, matchTime: 1 });
};

// Static method to find fixtures by team
fixtureSchema.statics.findByTeam = function(teamName: string) {
  return this.find({
    $or: [
      { homeTeam: teamName },
      { awayTeam: teamName }
    ],
    isDeleted: false
  }).sort({ week: 1, matchDate: 1 });
};

// Static method to find fixtures by competition and season
fixtureSchema.statics.findByCompetitionAndSeason = function(competition: string, season: string) {
  return this.find({ 
    competition, 
    season, 
    isDeleted: false 
  }).sort({ week: 1, matchDate: 1 });
};

// Static method to find finished fixtures
fixtureSchema.statics.findFinishedFixtures = function(limit: number = 100) {
  return this.find({
    status: 'finished',
    isDeleted: false,
    homeScore: { $exists: true },
    awayScore: { $exists: true }
  })
  .sort({ matchDate: -1 })
  .limit(limit);
};

export interface IFixtureModel extends mongoose.Model<IFixture> {
  findByWeek(week: number): mongoose.Query<IFixture[], IFixture>;
  findByTeam(teamName: string): mongoose.Query<IFixture[], IFixture>;
  findByCompetitionAndSeason(competition: string, season: string): mongoose.Query<IFixture[], IFixture>;
  findFinishedFixtures(limit?: number): mongoose.Query<IFixture[], IFixture>;
}

export const Fixture = mongoose.model<IFixture, IFixtureModel>('Fixture', fixtureSchema);
export type FixtureModel = typeof Fixture;
