import { Router } from 'express';
import { receiptController } from '../controllers/receiptController';

const router = Router();

// Gelen fişleri işlemek için POST endpoint'i
router.post('/receipts', receiptController.processReceipt);

// Kayıtlı logları getirmek için GET endpoint'i
router.get('/logs', receiptController.getLogs);

export default router;