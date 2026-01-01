import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import sequelize from './config/database';
import receiptRoutes from './routes/receiptRoutes';

// Modelleri Sequelize'a tanıtmak için import ediyoruz.
// Bu sayede sequelize.sync() çalıştığında tablolar oluşturulabilir.
import './models/RequestLog';

// .env dosyasındaki değişkenleri process.env'e yükler
dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Farklı origin'lerden (mobil emülatör gibi) gelen isteklere izin ver
app.use(express.json()); // Gelen isteklerdeki JSON body'leri parse etmek için

// API Key Güvenlik Middleware'i
const apiKeyMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const apiKey = req.get('x-api-key');
  const secretKey = process.env.API_SECRET_KEY || 'parla-secret-key-123';

  if (!apiKey || apiKey !== secretKey) {
    // Gelen key, beklenen secret ile eşleşmiyorsa 401 hatası dön
    return res.status(401).json({ message: 'Unauthorized' });
  }
  // Key doğruysa bir sonraki adıma geç
  next();
};

// Basit bir root endpoint'i
app.get('/', (req: Request, res: Response) => {
  res.send('Parla Middleware çalışıyor!');
});

// API Rotalarını güvenlik katmanıyla birlikte kullan
app.use('/api', apiKeyMiddleware, receiptRoutes);

const startServer = async () => {
  try {
    // Veritabanı bağlantısını test et
    await sequelize.authenticate();
    console.log('Veritabanı bağlantısı başarıyla kuruldu.');

    // Modelleri veritabanı ile senkronize et.
    // Not: { force: true } eklerseniz, uygulama her başladığında tabloları silip yeniden oluşturur.
    await sequelize.sync();
    console.log('Tüm modeller başarıyla senkronize edildi.');

    // Sunucuyu dinlemeye başla
    app.listen(PORT, () => {
      console.log(`\n✅ Sunucu http://localhost:${PORT} adresinde çalışıyor`);
      console.log('---');
      console.log('📱 Mobil emülatörlerden erişim için ipuçları:');
      console.log(`   > Android Emulator: http://10.0.2.2:${PORT}`);
      console.log(`   > iOS Emulator:     http://localhost:${PORT}`);
      console.log('---');
    });
  } catch (error) {
    console.error('❌ Sunucu başlatılırken bir hata oluştu:', error);
    process.exit(1); // Hata durumunda uygulamayı sonlandır
  }
};

startServer();