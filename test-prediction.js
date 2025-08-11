// 🎯 Tahmin Sistemi Test Script'i
// Bu dosyayı Node.js ile çalıştırarak tahmin sistemini test edebilirsiniz

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
let authToken = '';

// Test konfigürasyonu
const testConfig = {
  email: 'test@example.com',
  password: 'test123456',
  baseUrl: BASE_URL
};

// Console renkleri
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

// Test fonksiyonları
async function testAuth() {
  logInfo('🔐 Kimlik doğrulama testi başlatılıyor...');
  
  try {
    // Kullanıcı kaydı
    logInfo('Kullanıcı kaydı deneniyor...');
    const registerResponse = await axios.post(`${BASE_URL}/api/v1/auth/register`, {
      email: testConfig.email,
      password: testConfig.password,
      firstName: 'Test',
      lastName: 'User'
    });
    
    if (registerResponse.data.success) {
      logSuccess('Kullanıcı kaydı başarılı');
    } else {
      logWarning('Kullanıcı zaten mevcut olabilir');
    }
    
    // Kullanıcı girişi
    logInfo('Kullanıcı girişi deneniyor...');
    const loginResponse = await axios.post(`${BASE_URL}/api/v1/auth/login`, {
      email: testConfig.email,
      password: testConfig.password
    });
    
    if (loginResponse.data.success) {
      authToken = loginResponse.data.data.token;
      logSuccess('Kullanıcı girişi başarılı');
      logInfo(`Token: ${authToken.substring(0, 20)}...`);
    } else {
      throw new Error('Giriş başarısız');
    }
    
  } catch (error) {
    if (error.response?.data?.message?.includes('zaten mevcut')) {
      logWarning('Kullanıcı zaten mevcut, giriş deneniyor...');
      
      const loginResponse = await axios.post(`${BASE_URL}/api/v1/auth/login`, {
        email: testConfig.email,
        password: testConfig.password
      });
      
      if (loginResponse.data.success) {
        authToken = loginResponse.data.data.token;
        logSuccess('Kullanıcı girişi başarılı');
        logInfo(`Token: ${authToken.substring(0, 20)}...`);
      } else {
        throw new Error('Giriş başarısız');
      }
    } else {
      throw error;
    }
  }
}

async function testMatchIds() {
  logInfo('🏟️ Maç ID testi başlatılıyor...');
  
  try {
    const response = await axios.get(`${BASE_URL}/api/v1/tff/test-match-id`);
    
    if (response.data.success) {
      const { matches, fixtures } = response.data.data;
      
      logSuccess(`Maç ID testi başarılı`);
      logInfo(`Veritabanında ${matches.length} maç ve ${fixtures.length} fikstür bulundu`);
      
      if (matches.length > 0) {
        logInfo('Örnek maç ID\'leri:');
        matches.forEach((match, index) => {
          log(`  ${index + 1}. _id: ${match._id}`, 'cyan');
          log(`     tffId: ${match.tffId}`, 'cyan');
          log(`     Maç: ${match.homeTeam} vs ${match.awayTeam}`, 'cyan');
        });
      }
      
      if (fixtures.length > 0) {
        logInfo('Örnek fikstür ID\'leri:');
        fixtures.forEach((fixture, index) => {
          log(`  ${index + 1}. _id: ${fixture._id}`, 'magenta');
          log(`     tffId: ${fixture.tffId}`, 'magenta');
          log(`     Maç: ${fixture.homeTeam} vs ${fixture.awayTeam}`, 'magenta');
        });
      }
      
      return { matches, fixtures };
    } else {
      throw new Error('Maç ID testi başarısız');
    }
    
  } catch (error) {
    logError(`Maç ID testi hatası: ${error.message}`);
    throw error;
  }
}

async function testPrediction(matchId, homeScore, awayScore, description) {
  logInfo(`🎯 Tahmin testi: ${description}`);
  logInfo(`Maç ID: ${matchId}, Skor: ${homeScore}-${awayScore}`);
  
  try {
    const response = await axios.post(`${BASE_URL}/api/v1/predictions`, {
      matchId,
      homeScore,
      awayScore
    }, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      logSuccess(`Tahmin başarılı: ${description}`);
      logInfo(`Tahmin ID: ${response.data.data.prediction._id}`);
      
      if (response.data.data.matchInfo) {
        logInfo(`Maç bilgisi: ${response.data.data.matchInfo.homeTeam} vs ${response.data.data.matchInfo.awayTeam}`);
      }
      
      return response.data.data.prediction;
    } else {
      throw new Error(response.data.message || 'Tahmin başarısız');
    }
    
  } catch (error) {
    if (error.response?.data?.message) {
      logWarning(`Tahmin uyarısı: ${error.response.data.message}`);
    } else {
      logError(`Tahmin hatası: ${error.message}`);
    }
    throw error;
  }
}

async function testPredictionUpdate(predictionId, newHomeScore, newAwayScore) {
  logInfo(`🔄 Tahmin güncelleme testi`);
  logInfo(`Tahmin ID: ${predictionId}, Yeni Skor: ${newHomeScore}-${newAwayScore}`);
  
  try {
    const response = await axios.put(`${BASE_URL}/api/v1/predictions/${predictionId}`, {
      homeScore: newHomeScore,
      awayScore: newAwayScore
    }, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      logSuccess('Tahmin güncelleme başarılı');
      return response.data.data.prediction;
    } else {
      throw new Error(response.data.message || 'Güncelleme başarısız');
    }
    
  } catch (error) {
    if (error.response?.data?.message) {
      logWarning(`Güncelleme uyarısı: ${error.response.data.message}`);
    } else {
      logError(`Güncelleme hatası: ${error.message}`);
    }
    throw error;
  }
}

async function testUserPredictions() {
  logInfo('👤 Kullanıcı tahminleri testi başlatılıyor...');
  
  try {
    const response = await axios.get(`${BASE_URL}/api/v1/predictions/my`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      const predictions = response.data.data.predictions;
      logSuccess(`Kullanıcı tahminleri başarıyla getirildi`);
      logInfo(`Toplam ${predictions.length} tahmin bulundu`);
      
      predictions.forEach((prediction, index) => {
        log(`  ${index + 1}. Maç ID: ${prediction.matchId}`, 'cyan');
        log(`     Skor: ${prediction.homeScore}-${prediction.awayScore}`, 'cyan');
        log(`     Sonuç: ${prediction.predictedResult}`, 'cyan');
        log(`     Durum: ${prediction.status}`, 'cyan');
      });
      
      return predictions;
    } else {
      throw new Error('Tahminler getirilemedi');
    }
    
  } catch (error) {
    logError(`Kullanıcı tahminleri testi hatası: ${error.message}`);
    throw error;
  }
}

// Ana test fonksiyonu
async function runAllTests() {
  log('🚀 Tahmin Sistemi Test Suite Başlatılıyor...', 'bright');
  log('==========================================', 'bright');
  
  try {
    // 1. Kimlik doğrulama
    await testAuth();
    
    // 2. Maç ID'lerini test et
    const { matches, fixtures } = await testMatchIds();
    
    if (matches.length === 0 && fixtures.length === 0) {
      logWarning('Veritabanında maç verisi bulunamadı. Önce TFF scraping yapın.');
      return;
    }
    
    // 3. Tahmin oluşturma testleri
    let testPredictionId = null;
    
    if (matches.length > 0) {
      // _id ile tahmin testi
      const match = matches[0];
      try {
        const prediction = await testPrediction(
          match._id, 
          2, 
          1, 
          `_id ile tahmin (${match.homeTeam} vs ${match.awayTeam})`
        );
        testPredictionId = prediction._id;
      } catch (error) {
        logWarning(`_id ile tahmin testi başarısız: ${error.message}`);
      }
      
      // tffId ile tahmin testi
      try {
        await testPrediction(
          match.tffId, 
          1, 
          1, 
          `tffId ile tahmin (${match.homeTeam} vs ${match.awayTeam})`
        );
      } catch (error) {
        logWarning(`tffId ile tahmin testi başarısız: ${error.message}`);
      }
    }
    
    // 4. Tahmin güncelleme testi
    if (testPredictionId) {
      try {
        await testPredictionUpdate(testPredictionId, 3, 1);
      } catch (error) {
        logWarning(`Tahmin güncelleme testi başarısız: ${error.message}`);
      }
    }
    
    // 5. Kullanıcı tahminleri testi
    await testUserPredictions();
    
    logSuccess('🎉 Tüm testler tamamlandı!');
    
  } catch (error) {
    logError(`Test suite hatası: ${error.message}`);
  }
}

// Script çalıştırma
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  testAuth,
  testMatchIds,
  testPrediction,
  testPredictionUpdate,
  testUserPredictions,
  runAllTests
};
