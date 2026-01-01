import { Sequelize } from 'sequelize';

// SQLite veritabanı bağlantısını yapılandır
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './database.sqlite', // Proje ana dizininde database.sqlite dosyası oluşturulacak
  logging: false, // Konsolda SQL sorgularını gösterme
});

export default sequelize;