import { v4 as uuidv4 } from 'uuid';
import { executeHttpRequest } from '@sap-cloud-sdk/http-client';

// --- Yardımcı Fonksiyonlar ---
function safeString(value: any, defaultVal: string = ''): string {
  if (value === null || value === undefined) return defaultVal;
  return String(value);
}
function safeNumber(value: any): number {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return isNaN(parsed) ? 0 : parsed;
}
function safeDate(dateString: any): Date {
  if (!dateString) return new Date();
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? new Date() : date;
}

// --- Arayüzler ---
export interface ReceiptParseResult {
  meta: {
    company: string; sender: string; device: string; sentAt: string; platform: string;
  };
  header: {
    date?: string | null; time?: string | null; receiptNo?: string | null;
    total?: number | null; taxNumber?: string | null; taxOffice?: string | null;
    businessName?: string | null; address?: string | null;
  };
  items: {
    name?: string | null; quantity?: number | null; unitPrice?: number | null;
    totalPrice?: number | null; vatPercent?: number | null;
  }[];
}

interface SapHeaderPayload {
  ReceiptId: string; CompanyCode: string; DocumentDate: string; Currency: string;
  VendorId: string; TotalAmount: string; SubmittedBy: string; SubmittedAt: string; ExpenseType: string;
  CostCenter: string;
}
interface SapItemPayload {
  ReceiptId: string; ItemNo: number; Text: string; Amount: string; TaxCode: string; GlAccount: string;
}
interface SapDeepInsertPayload extends SapHeaderPayload {
  Items: SapItemPayload[];
}
function toODataDate(date: Date): string {
  return `/Date(${date.getTime()})/`;
}

/**
 * Gelen fiş verisini SAP'ye OData Deep Insert ile kaydeder.
 * YÖNTEM: Manuel Auth ve Token Yönetimi (Curl Simülasyonu)
 */
async function createReceiptInSap(receiptData: ReceiptParseResult): Promise<string> {
  const receiptId = uuidv4();
  console.log('[SAP Service] İşlem Başlatıldı. ID:', receiptId);

  // Veri Hazırlığı
  const headerDate = safeDate(receiptData.header?.date);
  const sentAtDate = safeDate(receiptData.meta?.sentAt);
  const totalAmountVal = safeNumber(receiptData.header?.total);
  const safeItems = Array.isArray(receiptData.items) ? receiptData.items : [];

  const payload: SapDeepInsertPayload = {
    ReceiptId: receiptId,
    CompanyCode: safeString(receiptData.meta?.company, 'PARLA'),
    DocumentDate: toODataDate(headerDate),
    Currency: 'TRY',
    VendorId: safeString(receiptData.header?.taxNumber, '1111111111'),
    TotalAmount: totalAmountVal.toFixed(2),
    SubmittedBy: safeString(receiptData.meta?.sender, 'UnknownUser'),
    SubmittedAt: toODataDate(sentAtDate),

    // Flutter'dan gelen expenseType'ı SAP'deki ExpenseType alanına atıyoruz
    ExpenseType: safeString((receiptData.header as any)?.expenseType, ''), 
    CostCenter: safeString((receiptData.header as any)?.costCenter, ''),

    
    Items: safeItems.map((item, index) => {
      const name = safeString(item.name, 'Ürün');
      const vat = safeNumber(item.vatPercent);
      const price = safeNumber(item.totalPrice);
      const itemText = vat > 0 ? `${name} (%${vat})` : name;
      return {
        ReceiptId: receiptId, ItemNo: index + 1, Text: itemText.substring(0, 50),
        Amount: price.toFixed(2), TaxCode: '', GlAccount: '',
      };
    }),
  };

  const destinationName = 'Parla-Dev-Test';
  const servicePath = '/sap/opu/odata/sap/Z_RECEIPT_SRV_SRV/FB60HeaderSet';
  const queryParams = 'sap-client=100'; 
  
  // !!! KRİTİK NOKTA: Kullanıcı adı ve şifreyi Base64'e çeviriyoruz !!!
  // Z_MW_USER:parla.middleware.
  const authHeader = 'Basic ' + Buffer.from('Z_MW_USER:parla.middleware.').toString('base64');

  try {
    // --- ADIM 1: TOKEN AL (GET) ---
    console.log('[SAP Service] 1. Adım: Token isteniyor (Authenticated)...');
    
    const csrfResponse = await executeHttpRequest(
      { destinationName: destinationName },
      {
        method: 'GET',
        url: `${servicePath}?${queryParams}`, 
        headers: {
          'Authorization': authHeader, // <--- İŞTE EKSİK OLAN ANAHTAR BU!
          'x-csrf-token': 'fetch',
          'Accept': '*/*' 
        }
      },
      { fetchCsrfToken: false }
    );

    const csrfToken = csrfResponse.headers['x-csrf-token'] || csrfResponse.headers['X-CSRF-Token'];
    const cookies = csrfResponse.headers['set-cookie'];

    console.log('[SAP Service] GET Yanıt Status:', csrfResponse.status);

    if (!csrfToken) {
        console.warn('--- UYARI: Token hala boş! ---');
        console.warn('Gelen Headerlar:', JSON.stringify(csrfResponse.headers));
        throw new Error('SAP CSRF Token vermedi! Yetkilendirme hatası olabilir.');
    } else {
        console.log('[SAP Service] Token başarıyla alındı.');
    }

    // --- ADIM 2: VERİ GÖNDER (POST) ---
    console.log('[SAP Service] 2. Adım: Veri Gönderiliyor (POST)...');

    // BU LOGU EKLE:
    console.log('--- GİDEN PAYLOAD (DİKKAT) ---');
    console.log(JSON.stringify(payload, null, 2)); 
    console.log('-------------------------------');

    const response = await executeHttpRequest(
      { destinationName: destinationName },
      {
        method: 'POST',
        url: `${servicePath}?${queryParams}`, 
        data: payload,
        headers: {
          'Authorization': authHeader, // POST yaparken de kimliğimizi gösteriyoruz
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'x-csrf-token': csrfToken, 
          'Cookie': cookies
        },
      },
      { fetchCsrfToken: false }
    );

    console.log('[SAP Service] POST Başarılı! Status:', response.status);
    
    const createdEntity = response.data?.d || response.data;
    if (createdEntity && createdEntity.ReceiptId) {
       return createdEntity.ReceiptId;
    }
    return receiptId;

  } catch (error: any) {
    console.error('--- SAP İŞLEM HATASI ---');
    let detailedMsg = error.message;

    if (error.response) {
        console.error('SAP HTTP Status:', error.response.status);
        try {
            console.error('SAP Error Data:', JSON.stringify(error.response.data));
            const sapError = error.response.data?.error?.message?.value;
            if (sapError) detailedMsg = `SAP Hatası: ${sapError}`;
        } catch (e) { /* ignore */ }
    } else if (error.request) {
        detailedMsg = 'SAP sunucusuna ulaşılamadı. (Ağ/Timeout)';
    }
    throw new Error(detailedMsg);
  }
}

export const SapService = { createReceiptInSap };