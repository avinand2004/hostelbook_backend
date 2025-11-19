import express from 'express';
import { getAdminStats, cleanupExpiredDocuments } from '../controllers/adminController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Admin dashboard stats
router.get('/stats', protect, admin, getAdminStats);

// Manual document cleanup
router.post('/cleanup-documents', protect, admin, cleanupExpiredDocuments);

export default router;
