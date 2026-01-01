import { DataTypes, Model, UUIDV4, Optional } from 'sequelize';
import sequelize from '../config/database';

// Modelin attributelarını tanımlayan interface

export enum LogStatus {
  PENDING = 0,
  SUCCESS = 1,
  ERROR = 2,
}

interface RequestLogAttributes {
  id: string;
  companyCode: string;
  senderDevice: string;
  senderUser: string;
  receiptDate: Date;
  status: LogStatus;
  errorMessage?: string;
  rawJson: string;
  sapDocumentNo?: string;
}

// 'id' alanı oluşturma sırasında opsiyonel olmalıdır, çünkü veritabanı tarafından atanır.
// Bu type, `RequestLog.create` metodu için kullanılır.
type RequestLogCreationAttributes = Optional<RequestLogAttributes, 'id'>;

// Sequelize Modelini oluştur
class RequestLog extends Model<RequestLogAttributes, RequestLogCreationAttributes> implements RequestLogAttributes {
  public id!: string;
  public companyCode!: string;
  public senderDevice!: string;
  public senderUser!: string;
  public receiptDate!: Date;
  public status!: LogStatus;
  public errorMessage?: string;
  public rawJson!: string;
  public sapDocumentNo?: string;
}

// Modeli ve alanlarını başlat
RequestLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    companyCode: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    senderDevice: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    senderUser: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    receiptDate: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    status: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: LogStatus.PENDING,
    },
    errorMessage: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    rawJson: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    sapDocumentNo: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'RequestLogs',
    timestamps: true, // createdAt ve updatedAt alanlarını otomatik yönetir
  }
);

export default RequestLog;