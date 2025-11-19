import express from 'express';
import {
  uploadDocuments,
  getMyDocuments,
  getPendingVerifications,
  getAllVerifications,
  approveVerification,
  rejectVerification,
  getUserVerificationStatus,
  getStudentDocuments
} from '../controllers/documentController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/upload')
  .post(protect, uploadDocuments);

router.route('/my-documents')
  .get(protect, getMyDocuments);

router.route('/pending')
  .get(protect, admin, getPendingVerifications);

router.route('/all')
  .get(protect, admin, getAllVerifications);

router.route('/approve/:id')
  .put(protect, admin, approveVerification);

router.route('/reject/:id')
  .put(protect, admin, rejectVerification);

router.route('/status/:id')
  .get(protect, admin, getUserVerificationStatus);

router.route('/student/:id')
  .get(protect, getStudentDocuments);

export default router;
