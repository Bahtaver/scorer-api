import mongoose, { Schema, Document } from 'mongoose';

export interface IMatch extends Document {
  tffId: string; // TFF'deki benzersiz ID
  fixtureId?: string; // Fikstür ID'si
  homeTeam: string;
  awayTeam: string;
  homeTeamScore?: number;
  awayTeamScore?: number;
  homeScore?: number; // TFF'den gelen skor
  awayScore?: number; // TFF'den gelen skor
  macId?: string; // TFF maç ID'si
  matchDate: Date;
  matchTime: string;
  status: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
  competition: string; // Lig adı
  season: string; // Sezon
  week: number; // Hafta
  venue?: string; // Stadyum
  referee?: string;
  homeTeamGoals?: Array<{
    minute: number;
    scorer: string;
    type: 'goal' | 'penalty' | 'own_goal';
  }>;
  awayTeamGoals?: Array<{
    minute: number;
    scorer: string;
    type: 'goal' | 'penalty' | 'own_goal';
  }>;
  cards?: Array<{
    minute: number;
    player: string;
    team: string;
    type: 'yellow' | 'red';
  }>;
  substitutions?: Array<{
    minute: number;
    team: string;
    playerIn: string;
    playerOut: string;
  }>;
  lastUpdated: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  
  // Instance methods
  isToday(): boolean;
  isThisWeek(): boolean;
}

const matchSchema = new Schema<IMatch>({
  tffId: { type: String, required: true, unique: true, index: true },
  homeTeam: { type: String, required: true, index: true },
  awayTeam: { type: String, required: true, index: true },
  homeTeamScore: { type: Number, min: 0 },
  awayTeamScore: { type: Number, min: 0 },
  homeScore: { type: Number, min: 0 },
  awayScore: { type: Number, min: 0 },
  macId: { type: String },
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
  week: { type: Number, required: true, index: true },
  venue: { type: String },
  referee: { type: String },
  homeTeamGoals: [{
    minute: { type: Number, required: true },
    scorer: { type: String, required: true },
    type: { 
      type: String, 
      enum: ['goal', 'penalty', 'own_goal'],
      default: 'goal'
    }
  }],
  awayTeamGoals: [{
    minute: { type: Number, required: true },
    scorer: { type: String, required: true },
    type: { 
      type: String, 
      enum: ['goal', 'penalty', 'own_goal'],
      default: 'goal'
    }
  }],
  cards: [{
    minute: { type: Number, required: true },
    player: { type: String, required: true },
    team: { type: String, required: true },
    type: { 
      type: String, 
      enum: ['yellow', 'red'],
      required: true
    }
  }],
  substitutions: [{
    minute: { type: Number, required: true },
    team: { type: String, required: true },
    playerIn: { type: String, required: true },
    playerOut: { type: String, required: true }
  }],
  lastUpdated: { type: Date, default: Date.now },
  isDeleted: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'matches'
});

// Compound indexes for efficient queries
matchSchema.index({ competition: 1, season: 1, week: 1 });
matchSchema.index({ homeTeam: 1, awayTeam: 1, matchDate: 1 });
matchSchema.index({ status: 1, matchDate: 1 });
matchSchema.index({ lastUpdated: 1 });

// Virtual for full time result
matchSchema.virtual('fullTimeResult').get(function() {
  if (this.homeTeamScore !== undefined && this.awayTeamScore !== undefined) {
    if (this.homeTeamScore > this.awayTeamScore) return 'H';
    if (this.homeTeamScore < this.awayTeamScore) return 'A';
    return 'D';
  }
  return null;
});

// Virtual for total goals
matchSchema.virtual('totalGoals').get(function() {
  if (this.homeTeamScore !== undefined && this.awayTeamScore !== undefined) {
    return this.homeTeamScore + this.awayTeamScore;
  }
  return null;
});

// Virtual for match is live
matchSchema.virtual('isLive').get(function() {
  return this.status === 'live';
});

// Virtual for match is finished
matchSchema.virtual('isFinished').get(function() {
  return this.status === 'finished';
});

// Method to check if match is today
matchSchema.methods.isToday = function(): boolean {
  const today = new Date();
  const matchDate = new Date(this.matchDate);
  return today.toDateString() === matchDate.toDateString();
};

// Method to check if match is this week
matchSchema.methods.isThisWeek = function(): boolean {
  const today = new Date();
  const matchDate = new Date(this.matchDate);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  
  return matchDate >= weekStart && matchDate <= weekEnd;
};

// Static method to find live matches
matchSchema.statics.findLiveMatches = function() {
  return this.find({ status: 'live', isDeleted: false });
};

// Static method to find today's matches
matchSchema.statics.findTodayMatches = function() {
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(startOfDay.getDate() + 1);
  
  return this.find({
    matchDate: { $gte: startOfDay, $lt: endOfDay },
    isDeleted: false
  });
};

// Static method to find this week's matches
matchSchema.statics.findThisWeekMatches = function() {
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);
  
  return this.find({
    matchDate: { $gte: weekStart, $lt: weekEnd },
    isDeleted: false
  });
};

// Static method to find matches by competition and season
matchSchema.statics.findByCompetitionAndSeason = function(competition: string, season: string) {
  return this.find({ 
    competition, 
    season, 
    isDeleted: false 
  }).sort({ week: 1, matchDate: 1 });
};

// Static method to find matches by team
matchSchema.statics.findByTeam = function(teamName: string) {
  return this.find({
    $or: [
      { homeTeam: teamName },
      { awayTeam: teamName }
    ],
    isDeleted: false
  }).sort({ matchDate: -1 });
};

// Static method to find finished matches for predictions
matchSchema.statics.findFinishedMatchesForPredictions = function(limit: number = 100) {
  return this.find({
    status: 'finished',
    isDeleted: false,
    homeTeamScore: { $exists: true },
    awayTeamScore: { $exists: true }
  })
  .sort({ matchDate: -1 })
  .limit(limit);
};

export interface IMatchModel extends mongoose.Model<IMatch> {
  findLiveMatches(): mongoose.Query<IMatch[], IMatch>;
  findTodayMatches(): mongoose.Query<IMatch[], IMatch>;
  findThisWeekMatches(): mongoose.Query<IMatch[], IMatch>;
  findByCompetitionAndSeason(competition: string, season: string): mongoose.Query<IMatch[], IMatch>;
  findByTeam(teamName: string): mongoose.Query<IMatch[], IMatch>;
  findFinishedMatchesForPredictions(limit?: number): mongoose.Query<IMatch[], IMatch>;
}

export const Match = mongoose.model<IMatch, IMatchModel>('Match', matchSchema);
export type MatchModel = typeof Match;
