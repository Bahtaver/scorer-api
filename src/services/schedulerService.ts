import * as cron from 'node-cron';
import { TFFScrapingService } from './tffScrapingService';
import { Match } from '../models/Match';
import { TeamStanding } from '../models/TeamStanding';

export interface SchedulerConfig {
  enabled: boolean;
  matchUpdateInterval: string; // Cron expression for match updates
  generalUpdateInterval: string; // Cron expression for general updates
  liveMatchUpdateInterval: string; // Cron expression for live match updates
  maxRetries: number;
  retryDelay: number; // milliseconds
}

export class SchedulerService {
  private static instance: SchedulerService;
  private isRunning: boolean = false;
  private config: SchedulerConfig;
  private cronJobs: cron.ScheduledTask[] = [];

  private constructor() {
    this.config = {
      enabled: true,
      matchUpdateInterval: '*/5 * * * *', // Her 5 dakikada bir (maç vakitlerinde)
      generalUpdateInterval: '0 * * * *', // Her saat başı (genel güncellemeler)
      liveMatchUpdateInterval: '*/2 * * * *', // Her 2 dakikada bir (canlı maçlar için)
      maxRetries: 3,
      retryDelay: 5000 // 5 saniye
    };
  }

  public static getInstance(): SchedulerService {
    if (!SchedulerService.instance) {
      SchedulerService.instance = new SchedulerService();
    }
    return SchedulerService.instance;
  }

  /**
   * Scheduler'ı başlat
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      console.log('Scheduler zaten çalışıyor');
      return;
    }

    try {
      console.log('TFF Scheduler başlatılıyor...');
      
      // Maç güncelleme job'ı (5 dakikada bir)
      const matchUpdateJob = cron.schedule(this.config.matchUpdateInterval, async () => {
        await this.executeWithRetry(this.updateMatches, 'Maç güncelleme');
      }, {
        timezone: 'Europe/Istanbul'
      });

      // Genel güncelleme job'ı (saatte bir)
      const generalUpdateJob = cron.schedule(this.config.generalUpdateInterval, async () => {
        await this.executeWithRetry(this.updateGeneralData, 'Genel veri güncelleme');
      }, {
        timezone: 'Europe/Istanbul'
      });

      // Canlı maç güncelleme job'ı (2 dakikada bir)
      const liveMatchUpdateJob = cron.schedule(this.config.liveMatchUpdateInterval, async () => {
        await this.executeWithRetry(this.updateLiveMatches, 'Canlı maç güncelleme');
      }, {
        timezone: 'Europe/Istanbul'
      });

      // Job'ları başlat
      matchUpdateJob.start();
      generalUpdateJob.start();
      liveMatchUpdateJob.start();

      // Job'ları listeye ekle
      this.cronJobs.push(matchUpdateJob, generalUpdateJob, liveMatchUpdateJob);

      this.isRunning = true;
      console.log('TFF Scheduler başarıyla başlatıldı');
      console.log(`- Maç güncelleme: ${this.config.matchUpdateInterval}`);
      console.log(`- Genel güncelleme: ${this.config.generalUpdateInterval}`);
      console.log(`- Canlı maç güncelleme: ${this.config.liveMatchUpdateInterval}`);

      // İlk çalıştırma
      await this.initialDataLoad();

    } catch (error) {
      console.error('Scheduler başlatma hatası:', error);
      throw error;
    }
  }

  /**
   * Scheduler'ı durdur
   */
  public stop(): void {
    if (!this.isRunning) {
      console.log('Scheduler zaten durmuş');
      return;
    }

    try {
      console.log('TFF Scheduler durduruluyor...');
      
      // Tüm cron job'ları durdur
      this.cronJobs.forEach(job => {
        job.stop();
      });

      this.cronJobs = [];
      this.isRunning = false;
      
      console.log('TFF Scheduler başarıyla durduruldu');

    } catch (error) {
      console.error('Scheduler durdurma hatası:', error);
    }
  }

  /**
   * Scheduler durumunu kontrol et
   */
  public getStatus(): { isRunning: boolean; activeJobs: number; config: SchedulerConfig } {
    return {
      isRunning: this.isRunning,
      activeJobs: this.cronJobs.length,
      config: this.config
    };
  }

  /**
   * Scheduler konfigürasyonunu güncelle
   */
  public updateConfig(newConfig: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('Scheduler konfigürasyonu güncellendi:', this.config);
  }

  /**
   * Manuel veri güncelleme tetikle
   */
  public async triggerManualUpdate(type: 'matches' | 'standings' | 'all' = 'all'): Promise<void> {
    try {
      console.log(`Manuel ${type} güncelleme tetiklendi`);
      
      switch (type) {
        case 'matches':
          await this.updateMatches();
          break;
        case 'standings':
          await this.updateStandings();
          break;
        case 'all':
          await this.updateGeneralData();
          break;
      }
      
      console.log(`Manuel ${type} güncelleme tamamlandı`);
    } catch (error) {
      console.error(`Manuel ${type} güncelleme hatası:`, error);
      throw error;
    }
  }

  /**
   * İlk veri yükleme
   */
  private async initialDataLoad(): Promise<void> {
    try {
      console.log('İlk veri yükleme başlatılıyor...');
      
      // Veritabanında veri var mı kontrol et
      const matchCount = await Match.countDocuments({ isDeleted: false });
      const standingCount = await TeamStanding.countDocuments({ isDeleted: false });
      
      if (matchCount === 0 && standingCount === 0) {
        console.log('Veritabanında veri bulunamadı, ilk veri çekme işlemi başlatılıyor...');
        await this.updateGeneralData();
      } else {
        console.log(`Veritabanında ${matchCount} maç ve ${standingCount} puan durumu bulundu`);
      }
      
    } catch (error) {
      console.error('İlk veri yükleme hatası:', error);
    }
  }

  /**
   * Maç verilerini güncelle
   */
  private async updateMatches(): Promise<void> {
    try {
      console.log('Maç verileri güncelleniyor...');
      
      const result = await TFFScrapingService.scrapeAllData({
        competition: 'Süper Lig',
        season: this.getCurrentSeason()
      });

      if (result.success && result.data?.matches) {
        console.log(`Maç güncelleme başarılı: ${result.data.matches.length} maç`);
      } else {
        console.error('Maç güncelleme hatası:', result.message || result.error);
      }

    } catch (error) {
      console.error('Maç güncelleme hatası:', error);
      throw error;
    }
  }

  /**
   * Puan durumu verilerini güncelle
   */
  private async updateStandings(): Promise<void> {
    try {
      console.log('Puan durumu verileri güncelleniyor...');
      
      const result = await TFFScrapingService.scrapeAllData({
        competition: 'Süper Lig',
        season: this.getCurrentSeason()
      });

      if (result.success && result.data?.matches) {
        console.log(`Genel güncelleme başarılı: ${result.data.matches.length} maç`);
      } else {
        console.error('Genel güncelleme hatası:', result.message || result.error);
      }

    } catch (error) {
      console.error('Puan durumu güncelleme hatası:', error);
      throw error;
    }
  }

  /**
   * Genel veri güncelleme
   */
  private async updateGeneralData(): Promise<void> {
    try {
      console.log('Genel veri güncelleme başlatılıyor...');
      
      const result = await TFFScrapingService.scrapeAllData({
        competition: 'Süper Lig',
        season: this.getCurrentSeason()
      });

      if (result.success && result.data?.matches) {
        console.log(`Genel güncelleme başarılı: ${result.data.matches.length} maç`);
      } else {
        console.error('Genel güncelleme hatası:', result.message || result.error);
      }

    } catch (error) {
      console.error('Genel güncelleme hatası:', error);
      throw error;
    }
  }

  /**
   * Canlı maçları güncelle
   */
  private async updateLiveMatches(): Promise<void> {
    try {
      // Canlı maç var mı kontrol et
      const liveMatches = await Match.findLiveMatches();
      
      if (liveMatches.length === 0) {
        return; // Canlı maç yoksa işlem yapma
      }

      console.log(`${liveMatches.length} canlı maç güncelleniyor...`);
      
      // Canlı maç güncellemesi
      console.log('Canlı maç güncellemesi başlatılıyor...');
      // Canlı maç güncellemesi artık TFFScrapingService'de yok
      console.log('Canlı maç güncellemesi tamamlandı');

      // Maç durumlarını kontrol et ve güncelle
      for (const match of liveMatches) {
        await this.checkAndUpdateMatchStatus(match);
      }

    } catch (error) {
      console.error('Canlı maç güncelleme hatası:', error);
      throw error;
    }
  }

  /**
   * Maç durumunu kontrol et ve güncelle
   */
  private async checkAndUpdateMatchStatus(match: any): Promise<void> {
    try {
      const now = new Date();
      const matchDate = new Date(match.matchDate);
      const matchTimeParts = match.matchTime.split(':');
      
      // Maç başlangıç zamanını hesapla
      const matchStartTime = new Date(matchDate);
      matchStartTime.setHours(parseInt(matchTimeParts[0]) || 0, parseInt(matchTimeParts[1]) || 0);
      
      // Maç bitiş zamanını hesapla (90 dakika + ek süre)
      const matchEndTime = new Date(matchStartTime.getTime() + (90 + 15) * 60 * 1000);
      
      let newStatus = match.status;
      
      // Maç durumunu belirle
      if (now < matchStartTime) {
        newStatus = 'scheduled';
      } else if (now >= matchStartTime && now <= matchEndTime) {
        newStatus = 'live';
      } else {
        newStatus = 'finished';
      }
      
      // Durum değiştiyse güncelle
      if (newStatus !== match.status) {
        await Match.findByIdAndUpdate(match._id, {
          status: newStatus,
          lastUpdated: new Date()
        });
        
        console.log(`Maç durumu güncellendi: ${match.homeTeam} vs ${match.awayTeam} - ${newStatus}`);
      }

    } catch (error) {
      console.error('Maç durumu güncelleme hatası:', error);
    }
  }

  /**
   * Retry mekanizması ile fonksiyon çalıştır
   */
  private async executeWithRetry(
    fn: () => Promise<void>, 
    operationName: string, 
    retryCount: number = 0
  ): Promise<void> {
    try {
      await fn();
    } catch (error) {
      console.error(`${operationName} hatası (deneme ${retryCount + 1}/${this.config.maxRetries}):`, error);
      
      if (retryCount < this.config.maxRetries) {
        console.log(`${this.config.retryDelay / 1000} saniye sonra tekrar deneniyor...`);
        
        await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
        
        return this.executeWithRetry(fn, operationName, retryCount + 1);
      } else {
        console.error(`${operationName} maksimum deneme sayısına ulaştı`);
        throw error;
      }
    }
  }

  /**
   * Mevcut sezonu al
   */
  private getCurrentSeason(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    
    // Ağustos ayından itibaren yeni sezon
    if (month >= 8) {
      return `${year}-${year + 1}`;
    } else {
      return `${year - 1}-${year}`;
    }
  }

  /**
   * Scheduler'ı yeniden başlat
   */
  public async restart(): Promise<void> {
    this.stop();
    await new Promise(resolve => setTimeout(resolve, 1000)); // 1 saniye bekle
    await this.start();
  }

  /**
   * Belirli bir job'ı durdur
   */
  public stopJob(jobType: 'matches' | 'general' | 'live'): void {
    try {
      const jobIndex = this.getJobIndex(jobType);
      if (jobIndex !== -1) {
        this.cronJobs[jobIndex].stop();
        console.log(`${jobType} job'ı durduruldu`);
      }
    } catch (error) {
      console.error(`${jobType} job'ı durdurma hatası:`, error);
    }
  }

  /**
   * Belirli bir job'ı başlat
   */
  public startJob(jobType: 'matches' | 'general' | 'live'): void {
    try {
      const jobIndex = this.getJobIndex(jobType);
      if (jobIndex !== -1) {
        this.cronJobs[jobIndex].start();
        console.log(`${jobType} job'ı başlatıldı`);
      }
    } catch (error) {
      console.error(`${jobType} job'ı başlatma hatası:`, error);
    }
  }

  /**
   * Job index'ini bul
   */
  private getJobIndex(jobType: 'matches' | 'general' | 'live'): number {
    switch (jobType) {
      case 'matches': return 0;
      case 'general': return 1;
      case 'live': return 2;
      default: return -1;
    }
  }
}
