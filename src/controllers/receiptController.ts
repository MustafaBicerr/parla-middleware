import { Request, Response } from 'express';
import RequestLog, { LogStatus } from '../models/RequestLog';
import { SapService, ReceiptParseResult } from '../services/sapService';

/**
 * Gelen fiş verisini işler, loglar ve SAP'ye gönderir.
 */
const processReceipt = async (req: Request, res: Response) => {
  const receiptData: ReceiptParseResult = req.body;
  let logEntry: RequestLog | null = null;



    // ... kodun geri kalanı ...

  try {
    // 1. Gelen isteği "Kuyrukta" olarak veritabanına logla.
      // --- BU LOGU EKLE ---
    console.log('🚨🚨🚨 FLUTTER HAM REQUEST BODY 🚨🚨🚨');
    console.log(JSON.stringify(req.body, null, 2));
    console.log('🚨🚨🚨 ------------------------- 🚨🚨🚨');
    
    logEntry = await RequestLog.create({
      companyCode: receiptData.meta.company,
      senderDevice: receiptData.meta.device,
      senderUser: receiptData.meta.sender,
      receiptDate: receiptData.header.date ? new Date(receiptData.header.date) : new Date(),
      status: LogStatus.PENDING,
      rawJson: JSON.stringify(receiptData),
    });

    // 2. SAP servisini çağırarak veriyi gönder.
    const sapDocumentNo = await SapService.createReceiptInSap(receiptData);

    // 3. Başarılı olursa: Log kaydını "Başarılı" olarak güncelle.
    await logEntry.update({
      status: LogStatus.SUCCESS,
      sapDocumentNo: sapDocumentNo,
    });

    res.status(200).json({
      message: 'Receipt processed successfully.',
      sapDocumentNo: sapDocumentNo,
    });
 // ... kodun üst kısımları ...

} catch (error: any) {
    console.error("================ HATA DETAY RAPORU ================");
    
    // 1. Flutter'dan gelen veriyi kontrol edelim (Biraderin şüphesi)
    if (req.body) {
        console.error("Flutter'dan Gelen Veri:", JSON.stringify(req.body));
    } else {
        console.error("Flutter'dan veri GELMEDİ (Body boş)!");
    }

    // 2. SAP Hatasını Güvenli Okuyalım (Benim şüphem)
    let errorAnswer = "Bilinmiyor";
    
    if (error.response) {
        // SAP bir cevap döndü ama hata koduyla (örn: 400, 500)
        console.error("SAP HTTP Durum Kodu:", error.response.status);
        if (error.response.data) {
             // Data bazen buffer, bazen obje, bazen string olabilir. Güvenli çevirelim.
             try {
                errorAnswer = Buffer.isBuffer(error.response.data) 
                    ? error.response.data.toString() 
                    : JSON.stringify(error.response.data);
             } catch (e) {
                errorAnswer = "Data okunamadı: " + error.response.data;
             }
        }
    } else if (error.request) {
        // İstek yapıldı ama SAP'den hiç cevap gelmedi (Timeout, Network hatası)
        errorAnswer = "SAP Sistemine Ulaşılamadı! (Cevap yok). Network/SCC kontrolü gerekli.";
    } else {
        // İstek daha yapılamadan patladı
        errorAnswer = error.message;
    }

    console.error("HATA SEBEBİ:", errorAnswer);
    console.error("==================================================");

    // Uygulamayı çökertmeden Flutter'a düzgün cevap dön
    res.status(500).json({ 
        message: "Fiş işlenirken sunucuda hata oluştu.", 
        technicalError: errorAnswer 
    });
}
};

/**
 * Veritabanındaki son 50 log kaydını getirir.
 */
const getLogs = async (req: Request, res: Response) => {
  try {
    const logs = await RequestLog.findAll({
      limit: 50,
      order: [['createdAt', 'DESC']],
    });
    res.status(200).json(logs);
  } catch (error: any) {
    res.status(500).json({
      message: 'Failed to retrieve logs.',
      error: error.message,
    });
  }
};

export const receiptController = {
  processReceipt,
  getLogs,
};