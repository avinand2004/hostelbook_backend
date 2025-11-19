import express from 'express';
import { uploadSingle, uploadMultiple, deleteImage } from '../controllers/uploadController.js';
import { upload } from '../utils/uploadUtils.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Upload single image
router.post('/single', protect, upload.single('image'), uploadSingle);

// Upload multiple images (max 10)
router.post('/multiple', protect, upload.array('images', 10), uploadMultiple);

// Delete image
router.delete('/:publicId', protect, deleteImage);

export default router;