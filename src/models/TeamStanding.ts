import mongoose, { Schema, Document } from 'mongoose';

export interface ITeamStanding extends Document {
  teamName: string;
  competition: string;
  season: string;
  week: number;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  lastFiveResults: Array<'W' | 'D' | 'L'>; // Son 5 maç sonucu
  form: string; // Form string (örn: "WWDLW")
  homeStats: {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
  };
  awayStats: {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
  };
  lastUpdated: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  
  // Instance methods
  updateForm(): void;
  addResult(result: 'W' | 'D' | 'L'): void;
}

const teamStandingSchema = new Schema<ITeamStanding>({
  teamName: { type: String, required: true, index: true },
  competition: { type: String, required: true, index: true },
  season: { type: String, required: true, index: true },
  week: { type: Number, required: true, index: true },
  position: { type: Number, required: true, min: 1 },
  played: { type: Number, required: true, min: 0, default: 0 },
  won: { type: Number, required: true, min: 0, default: 0 },
  drawn: { type: Number, required: true, min: 0, default: 0 },
  lost: { type: Number, required: true, min: 0, default: 0 },
  goalsFor: { type: Number, required: true, min: 0, default: 0 },
  goalsAgainst: { type: Number, required: true, min: 0, default: 0 },
  goalDifference: { type: Number, required: true, default: 0 },
  points: { type: Number, required: true, min: 0, default: 0 },
  lastFiveResults: [{
    type: String,
    enum: ['W', 'D', 'L'],
    default: []
  }],
  form: { type: String, default: '' },
  homeStats: {
    played: { type: Number, default: 0 },
    won: { type: Number, default: 0 },
    drawn: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    goalsFor: { type: Number, default: 0 },
    goalsAgainst: { type: Number, default: 0 }
  },
  awayStats: {
    played: { type: Number, default: 0 },
    won: { type: Number, default: 0 },
    drawn: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    goalsFor: { type: Number, default: 0 },
    goalsAgainst: { type: Number, default: 0 }
  },
  lastUpdated: { type: Date, default: Date.now },
  isDeleted: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: 'team_standings'
});

// Compound indexes for efficient queries
teamStandingSchema.index({ competition: 1, season: 1, week: 1 });
teamStandingSchema.index({ teamName: 1, competition: 1, season: 1 });
teamStandingSchema.index({ position: 1, competition: 1, season: 1 });
teamStandingSchema.index({ lastUpdated: 1 });

// Virtual for win percentage
teamStandingSchema.virtual('winPercentage').get(function() {
  if (this.played === 0) return 0;
  return Math.round((this.won / this.played) * 100);
});

// Virtual for unbeaten streak
teamStandingSchema.virtual('unbeatenStreak').get(function() {
  let streak = 0;
  for (let i = this.lastFiveResults.length - 1; i >= 0; i--) {
    if (this.lastFiveResults[i] === 'L') break;
    streak++;
  }
  return streak;
});

// Virtual for win streak
teamStandingSchema.virtual('winStreak').get(function() {
  let streak = 0;
  for (let i = this.lastFiveResults.length - 1; i >= 0; i--) {
    if (this.lastFiveResults[i] !== 'W') break;
    streak++;
  }
  return streak;
});

// Virtual for goals per game
teamStandingSchema.virtual('goalsPerGame').get(function() {
  if (this.played === 0) return 0;
  return Math.round((this.goalsFor / this.played) * 10) / 10;
});

// Virtual for goals conceded per game
teamStandingSchema.virtual('goalsConcededPerGame').get(function() {
  if (this.played === 0) return 0;
  return Math.round((this.goalsAgainst / this.played) * 10) / 10;
});

// Method to update form string
teamStandingSchema.methods.updateForm = function() {
  this.form = this.lastFiveResults.join('');
};

// Method to add result to last five
teamStandingSchema.methods.addResult = function(result: 'W' | 'D' | 'L') {
  this.lastFiveResults.push(result);
  if (this.lastFiveResults.length > 5) {
    this.lastFiveResults.shift();
  }
  this.updateForm();
};

// Static method to find standings by competition and season
teamStandingSchema.statics.findByCompetitionAndSeason = function(competition: string, season: string, week?: number) {
  const query: any = { competition, season, isDeleted: false };
  if (week) query.week = week;
  
  return this.find(query).sort({ position: 1 });
};

// Static method to find team standings
teamStandingSchema.statics.findByTeam = function(teamName: string, competition?: string, season?: string) {
  const query: any = { teamName, isDeleted: false };
  if (competition) query.competition = competition;
  if (season) query.season = season;
  
  return this.find(query).sort({ season: -1, week: -1 });
};

// Static method to find top teams
teamStandingSchema.statics.findTopTeams = function(competition: string, season: string, limit: number = 10) {
  return this.find({
    competition,
    season,
    isDeleted: false
  })
  .sort({ position: 1 })
  .limit(limit);
};

// Static method to find relegation zone teams
teamStandingSchema.statics.findRelegationZone = function(competition: string, season: string, limit: number = 3) {
  return this.find({
    competition,
    season,
    isDeleted: false
  })
  .sort({ position: -1 })
  .limit(limit);
};

// Static method to find teams by form
teamStandingSchema.statics.findByForm = function(competition: string, season: string, form: string) {
  return this.find({
    competition,
    season,
    form: { $regex: form, $options: 'i' },
    isDeleted: false
  }).sort({ position: 1 });
};

// Static method to find teams with best home/away records
teamStandingSchema.statics.findBestHomeTeams = function(competition: string, season: string, limit: number = 5) {
  return this.find({
    competition,
    season,
    isDeleted: false
  })
  .sort({ 'homeStats.won': -1, 'homeStats.goalsFor': -1 })
  .limit(limit);
};

teamStandingSchema.statics.findBestAwayTeams = function(competition: string, season: string, limit: number = 5) {
  return this.find({
    competition,
    season,
    isDeleted: false
  })
  .sort({ 'awayStats.won': -1, 'awayStats.goalsFor': -1 })
  .limit(limit);
};

export interface ITeamStandingModel extends mongoose.Model<ITeamStanding> {
  findByCompetitionAndSeason(competition: string, season: string, week?: number): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findByTeam(teamName: string, competition?: string, season?: string): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findTopTeams(competition: string, season: string, limit?: number): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findRelegationZone(competition: string, season: string, limit?: number): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findByForm(competition: string, season: string, form: string): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findBestHomeTeams(competition: string, season: string, limit?: number): mongoose.Query<ITeamStanding[], ITeamStanding>;
  findBestAwayTeams(competition: string, season: string, limit?: number): mongoose.Query<ITeamStanding[], ITeamStanding>;
}

export const TeamStanding = mongoose.model<ITeamStanding, ITeamStandingModel>('TeamStanding', teamStandingSchema);
export type TeamStandingModel = typeof TeamStanding;
