import axios from 'axios';
import * as cheerio from 'cheerio';
import { Match, IMatch } from '../models/Match';
import { Fixture, IFixture } from '../models/Fixture';

// HTML entity decoder fonksiyonu
function decodeHtmlEntities(text: string): string {
  const entities: { [key: string]: string } = {
    '&ccedil;': 'ç', '&Ccedil;': 'Ç',
    '&gbreve;': 'ğ', '&Gbreve;': 'Ğ',
    '&igrave;': 'ı', '&Igrave;': 'I',
    '&ouml;': 'ö', '&Ouml;': 'Ö',
    '&scedil;': 'ş', '&Scedil;': 'Ş',
    '&uuml;': 'ü', '&Uuml;': 'Ü',
    '&iacute;': 'í', '&Iacute;': 'Í',
    '&aacute;': 'á', '&Aacute;': 'Á',
    '&eacute;': 'é', '&Eacute;': 'É',
    '&oacute;': 'ó', '&Oacute;': 'Ó',
    '&uacute;': 'ú', '&Uacute;': 'Ú'
  };
  
  let decodedText = text;
  for (const [entity, char] of Object.entries(entities)) {
    decodedText = decodedText.replace(new RegExp(entity, 'g'), char);
  }
  
  // Windows-1254 encoding'den gelen bozuk karakterleri düzelt
  const charMap: { [key: string]: string } = {
    'Ý': 'İ', 'ý': 'ı',
    'Þ': 'Ş', 'þ': 'ş'
  };
  
  for (const [badChar, goodChar] of Object.entries(charMap)) {
    decodedText = decodedText.replace(new RegExp(badChar, 'g'), goodChar);
  }
  
  return decodedText;
}

export interface TFFScrapingResult {
  success: boolean;
  message: string;
  data?: {
    matches?: IMatch[];
    fixtures?: IFixture[];
  };
  error?: string;
}

export interface ScrapingOptions {
  competition?: string;
  season?: string;
  forceUpdate?: boolean;
}

export class TFFScrapingService {
  private static readonly BASE_URL = 'https://www.tff.org/default.aspx?pageID=198';
  private static readonly USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
  private static readonly REQUEST_TIMEOUT = 30000; // 30 saniye

  /**
   * Ana scraping metodu - sadece haftanın maçlarını çeker
   */
  static async scrapeAllData(options: ScrapingOptions = {}): Promise<TFFScrapingResult> {
    try {
      console.log('TFF haftanın maçları veri çekme işlemi başlatılıyor...');
      
      // HTML içeriğini çek
      const html = await this.fetchHTML();
      if (!html) {
        return {
          success: false,
          message: 'HTML içeriği çekilemedi',
          error: 'HTML fetch failed'
        };
      }

      const $ = cheerio.load(html, {
        xmlMode: false
      });
      
      console.log('HTML içeriği yüklendi');
      
      // Haftanın maçları tablosunu bul
      const haftaninMaclariTable = $('table[id*="dtlHaftaninMaclari"]');
      
      if (haftaninMaclariTable.length === 0) {
        console.log('Haftanın maçları tablosu bulunamadı');
        return {
          success: false,
          message: 'Haftanın maçları tablosu bulunamadı',
          error: 'Table not found'
        };
      }

      console.log('Haftanın maçları tablosu bulundu');
      
      // Maç verilerini çek
      const matches = await this.scrapeHaftaninMaclari($, haftaninMaclariTable, options);
      
      // Verileri veritabanına kaydet
      if (matches && matches.length > 0) {
        await this.saveMatches(matches);
      }

      console.log(`TFF veri çekme tamamlandı: ${matches?.length || 0} maç`);

      return {
        success: true,
        message: 'Veri çekme başarılı',
        data: {
          matches
        }
      };

    } catch (error) {
      console.error('TFF scraping hatası:', error);
      return {
        success: false,
        message: 'Veri çekme sırasında hata oluştu',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * HTML içeriğini çek
   */
  private static async fetchHTML(): Promise<string | null> {
    try {
      const response = await axios.get(this.BASE_URL, {
        headers: {
          'User-Agent': this.USER_AGENT,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        },
        timeout: this.REQUEST_TIMEOUT,
        responseType: 'arraybuffer'
      });

      // Windows-1254 (Turkish) encoding'i UTF-8'e çevir
      const buffer = Buffer.from(response.data);
      const html = buffer.toString('latin1'); // Windows-1254 için latin1 kullan
      
      return html;
    } catch (error) {
      console.error('HTML fetch hatası:', error);
      return null;
    }
  }

  /**
   * Haftanın maçları tablosundan maç verilerini çek
   */
  private static async scrapeHaftaninMaclari($: cheerio.CheerioAPI, table: cheerio.Cheerio<any>, options: ScrapingOptions): Promise<IMatch[]> {
    try {
      const matches: IMatch[] = [];
      
      // Haftanın maçları tablosundaki her satırı işle
      table.find('tr.haftaninMaclariTr').each((_, row) => {
        const $row = $(row);
        
        try {
          const match = this.parseHaftaninMaclariRow($row, options);
          if (match) {
            matches.push(match);
          }
        } catch (error) {
          console.error('Maç satırı parse hatası:', error);
        }
      });

      console.log(`${matches.length} maç verisi çekildi`);
      return matches;

    } catch (error) {
      console.error('Haftanın maçları scraping hatası:', error);
      return [];
    }
  }

  /**
   * Haftanın maçları tablosundan maç satırını parse et
   */
  private static parseHaftaninMaclariRow($row: cheerio.Cheerio<any>, options: ScrapingOptions): IMatch | null {
    try {
      // Tarih ve saat bilgilerini al
      const tarihText = $row.find('.haftaninMaclariTarih span[id*="lblTarih"]').text().trim();
      const saatText = $row.find('.haftaninMaclariTarih span[id*="lblSaat"]').text().trim();
      
      // Takım bilgilerini al ve decode et
      const evSahibi = decodeHtmlEntities($row.find('.haftaninMaclariEv span').text().trim());
      const deplasman = decodeHtmlEntities($row.find('.haftaninMaclariDeplasman span').text().trim());
      
      // Skor bilgisini al
      const skorText = $row.find('.haftaninMaclariSkor').text().trim();
      
      // Maç ID'sini al
      const macIdLink = $row.find('.haftaninMaclariSkor a').attr('href');
      const macId = macIdLink?.match(/macId=(\d+)/)?.[1] || '';

      // Geçersiz veri kontrolü
      if (!tarihText || !saatText || !evSahibi || !deplasman) {
        return null;
      }

      // Tarih formatını parse et
      const matchDate = this.parseTurkishDate(tarihText);
      if (!matchDate) {
        return null;
      }

      // Maç durumunu belirle
      const status = this.determineMatchStatus(skorText);
      
      // Skor bilgisini parse et
      let homeScore: number | undefined;
      let awayScore: number | undefined;
      
      if (status === 'finished' && skorText.includes('-')) {
        const scoreParts = skorText.split('-').map(s => s.trim());
        if (scoreParts.length === 2) {
          homeScore = parseInt(scoreParts[0]) || 0;
          awayScore = parseInt(scoreParts[1]) || 0;
        }
      }

      // Maç objesi oluştur
      const match: Partial<IMatch> = {
        tffId: this.generateTFFId(evSahibi, deplasman, matchDate),
        homeTeam: evSahibi,
        awayTeam: deplasman,
        matchDate,
        matchTime: saatText,
        status,
        competition: options.competition || 'Trendyol Süper Lig',
        season: options.season || this.getCurrentSeason(),
        week: this.calculateWeek(matchDate),
        venue: undefined,
        homeScore,
        awayScore,
        macId
      };

      return match as IMatch;

    } catch (error) {
      console.error('Haftanın maçları satırı parse hatası:', error);
      return null;
    }
  }

  /**
   * Maç durumunu belirle
   */
  private static determineMatchStatus(skorText: string): 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled' {
    if (!skorText || skorText.trim() === '') {
      return 'scheduled';
    }
    
    if (skorText.includes('-') && skorText.match(/\d+\s*-\s*\d+/)) {
      return 'finished';
    }
    
    return 'scheduled';
  }

  /**
   * Türkçe tarih formatını parse et
   */
  private static parseTurkishDate(dateStr: string): Date | null {
    try {
      // Türkçe tarih formatlarını dene
      const dateFormats = [
        /(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{4})/, // 15.12.2024
        /(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/, // 15/12/2024
        /(\d{1,2})\s*-\s*(\d{1,2})\s*-\s*(\d{4})/,   // 15-12-2024
      ];

      for (const format of dateFormats) {
        const match = dateStr.match(format);
        if (match) {
          const day = parseInt(match[1]);
          const month = parseInt(match[2]) - 1; // JavaScript'te ay 0'dan başlar
          const year = parseInt(match[3]);
          
          return new Date(year, month, day);
        }
      }

      return null;
    } catch (error) {
      console.error('Tarih parse hatası:', error);
      return null;
    }
  }

  /**
   * Hafta hesapla
   */
  private static calculateWeek(matchDate: Date): number {
    const seasonStart = new Date(matchDate.getFullYear(), 7, 1); // Ağustos ayında sezon başlar
    const diffTime = Math.abs(matchDate.getTime() - seasonStart.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.ceil(diffDays / 7);
  }

  /**
   * Mevcut sezonu al
   */
  private static getCurrentSeason(): string {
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
   * TFF ID oluştur
   */
  private static generateTFFId(homeTeam: string, awayTeam: string, matchDate: Date): string {
    const dateStr = matchDate.toISOString().split('T')[0];
    const teamStr = `${homeTeam}_${awayTeam}`.replace(/\s+/g, '_').toLowerCase();
    return `tff_${dateStr}_${teamStr}`;
  }

  /**
   * Maçları veritabanına kaydet
   */
  private static async saveMatches(matches: IMatch[]): Promise<void> {
    try {
      for (const match of matches) {
        // Mevcut maçı kontrol et
        const existingMatch = await Match.findOne({ tffId: match.tffId });
        
        if (existingMatch) {
          // Mevcut maçı güncelle
          await Match.findByIdAndUpdate(existingMatch._id, {
            ...match,
            lastUpdated: new Date()
          });
        } else {
          // Yeni maç ekle
          await Match.create(match);
        }
      }
      
      console.log(`${matches.length} maç veritabanına kaydedildi/güncellendi`);
    } catch (error) {
      console.error('Maç kaydetme hatası:', error);
    }
  }

  /**
   * Tüm haftaların fikstürünü çek
   */
  static async scrapeAllFixtures(options: ScrapingOptions = {}): Promise<TFFScrapingResult> {
    try {
      console.log('TFF tüm haftaların fikstürü veri çekme işlemi başlatılıyor...');
      
      // HTML içeriğini çek
      const html = await this.fetchHTML();
      if (!html) {
        return {
          success: false,
          message: 'HTML içeriği çekilemedi',
          error: 'HTML fetch failed'
        };
      }

      const $ = cheerio.load(html, {
        xmlMode: false
      });
      
      console.log('HTML içeriği yüklendi');
      
      // Tüm haftalık fikstür tablolarını bul
      const weekTables = $('table').filter((_, table) => {
        const $table = $(table);
        const text = $table.text();
        return text.includes('Hafta') && text.includes('-');
      });
      
      if (weekTables.length === 0) {
        console.log('Haftalık fikstür tabloları bulunamadı');
        return {
          success: false,
          message: 'Haftalık fikstür tabloları bulunamadı',
          error: 'Week tables not found'
        };
      }

      console.log(`${weekTables.length} haftalık fikstür tablosu bulundu`);
      
      // Tüm fikstür verilerini çek
      const fixtures = await this.scrapeAllWeekFixtures($, weekTables, options);
      
      // Verileri veritabanına kaydet
      if (fixtures && fixtures.length > 0) {
        await this.saveFixtures(fixtures);
      }

      console.log(`TFF fikstür veri çekme tamamlandı: ${fixtures?.length || 0} maç`);

      return {
        success: true,
        message: 'Fikstür veri çekme başarılı',
        data: {
          fixtures
        }
      };

    } catch (error) {
      console.error('TFF fikstür scraping hatası:', error);
      return {
        success: false,
        message: 'Fikstür veri çekme sırasında hata oluştu',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Tüm haftalık fikstür tablolarından veri çek
   */
  private static async scrapeAllWeekFixtures($: cheerio.CheerioAPI, weekTables: cheerio.Cheerio<any>, options: ScrapingOptions): Promise<IFixture[]> {
    try {
      const fixtures: IFixture[] = [];
      
      // Her hafta tablosunu işle
      weekTables.each((_, weekTable) => {
        const $weekTable = $(weekTable);
        const weekText = $weekTable.find('.belirginYazi').first().text().trim();
        const weekNumber = parseInt(weekText.match(/(\d+)\.Hafta/)?.[1] || '0');
        
        if (weekNumber === 0) return;
        
        console.log(`${weekNumber}. Hafta fikstürü işleniyor...`);
        
        // Bu haftadaki maçları bul
        const matchRows = $weekTable.find('tr').filter((_, row) => {
          const $row = $(row);
          const cells = $row.find('td');
          return cells.length === 3 && $row.text().includes('-');
        });

        matchRows.each((_, row) => {
          const $row = $(row);
          const fixture = this.parseWeekFixtureRow($row, weekNumber, options);
          if (fixture) {
            fixtures.push(fixture);
          }
        });
      });

      console.log(`${fixtures.length} fikstür verisi çekildi`);
      return fixtures;

    } catch (error) {
      console.error('Haftalık fikstür scraping hatası:', error);
      return [];
    }
  }

  /**
   * Haftalık fikstür tablosundan maç satırını parse et
   */
  private static parseWeekFixtureRow($row: cheerio.Cheerio<any>, weekNumber: number, options: ScrapingOptions): IFixture | null {
    try {
      // Hücre içeriklerini al
      const cells = $row.find('td');
      
      if (cells.length < 3) {
        return null;
      }

      const homeTeam = decodeHtmlEntities($row.find(cells[0]).text().trim());
      const vsText = $row.find(cells[1]).text().trim();
      const awayTeam = decodeHtmlEntities($row.find(cells[2]).text().trim());

      // Geçersiz veri kontrolü
      if (!homeTeam || !awayTeam || vsText !== '-') {
        return null;
      }

      // TFF websitesinde tarih ve saat bilgisi yok, varsayılan değerler kullan
      const currentDate = new Date();
      const matchDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + weekNumber * 7);
      const matchTime = '20:00'; // Varsayılan maç saati

      // Fikstür objesi oluştur
      const fixture: Partial<IFixture> = {
        tffId: this.generateFixtureId(homeTeam, awayTeam, weekNumber, options.season || this.getCurrentSeason()),
        week: weekNumber,
        homeTeam,
        awayTeam,
        matchDate,
        matchTime,
        status: 'scheduled',
        competition: options.competition || 'Trendyol Süper Lig',
        season: options.season || this.getCurrentSeason()
      };

      return fixture as IFixture;

    } catch (error) {
      console.error('Haftalık fikstür satırı parse hatası:', error);
      return null;
    }
  }

  /**
   * Fikstür ID oluştur
   */
  private static generateFixtureId(homeTeam: string, awayTeam: string, week: number, season: string): string {
    const teamStr = `${homeTeam}_${awayTeam}`.replace(/\s+/g, '_').toLowerCase();
    return `tff_fixture_${season}_week${week}_${teamStr}`;
  }

  /**
   * Fikstürleri veritabanına kaydet
   */
  private static async saveFixtures(fixtures: IFixture[]): Promise<void> {
    try {
      for (const fixture of fixtures) {
        // Mevcut fikstürü kontrol et
        const existingFixture = await Fixture.findOne({ tffId: fixture.tffId });
        
        if (existingFixture) {
          // Mevcut fikstürü güncelle
          await Fixture.findByIdAndUpdate(existingFixture._id, {
            ...fixture,
            lastUpdated: new Date()
          });
        } else {
          // Yeni fikstür ekle
          await Fixture.create(fixture);
        }
      }
      
      console.log(`${fixtures.length} fikstür veritabanına kaydedildi/güncellendi`);
    } catch (error) {
      console.error('Fikstür kaydetme hatası:', error);
    }
  }
}