import { IMatch } from '../models/Match';
import { ISystemSettings } from '../models/SystemSettings';

// Mock Maç Verileri
export const mockMatches: Partial<IMatch>[] = [
  {
    tffId: "283562",
    homeTeam: "Galatasaray",
    awayTeam: "Fenerbahçe",
    matchDate: new Date("2024-01-20"),
    matchTime: "20:00",
    status: "scheduled",
    competition: "Süper Lig",
    season: "2023-2024",
    week: 20,
    venue: "NEF Arena"
  },
  {
    tffId: "283563",
    homeTeam: "Beşiktaş",
    awayTeam: "Trabzonspor",
    matchDate: new Date("2024-01-21"),
    matchTime: "16:00",
    status: "scheduled",
    competition: "Süper Lig",
    season: "2023-2024",
    week: 20,
    venue: "Vodafone Park"
  },
  {
    tffId: "283564",
    homeTeam: "Adana Demirspor",
    awayTeam: "Konyaspor",
    matchDate: new Date("2024-01-19"),
    matchTime: "19:00",
    status: "finished",
    homeScore: 2,
    awayScore: 1,
    competition: "Süper Lig",
    season: "2023-2024",
    week: 20,
    venue: "5 Ocak Fatih Terim Stadyumu"
  }
];

// Mock Sistem Ayarları
export const mockSystemSettings: Partial<ISystemSettings> = {
  predictionTimeRules: {
    allowPredictionsAfterMatchStart: false
  },
  predictionChangeRules: {
    allowUnlimitedChanges: false,
    allowChangesAfterMatchStart: false
  },
  systemSettings: {
    predictionPoints: {
      exactScore: 10,
      correctResult: 3,
      wrongPrediction: 0
    },
    maxPredictionsPerMatch: 1
  }
};

// Mock Kullanıcı Verileri
export const mockUsers = [
  {
    email: "admin@example.com",
    password: "12345678",
    firstName: "Admin",
    lastName: "User",
    role: "admin"
  },
  {
    email: "user@example.com", 
    password: "12345678",
    firstName: "Normal",
    lastName: "User",
    role: "user"
  }
];

// Test için yardımcı fonksiyonlar
export const createMockMatch = (overrides: Partial<IMatch> = {}): Partial<IMatch> => {
  return {
    tffId: `mock_${Date.now()}`,
    homeTeam: "Ev Sahibi Takım",
    awayTeam: "Deplasman Takım",
    matchDate: new Date(),
    matchTime: "20:00",
    status: "scheduled",
    competition: "Süper Lig",
    season: "2023-2024",
    week: 1,
    venue: "Test Stadyumu",
    ...overrides
  };
};
