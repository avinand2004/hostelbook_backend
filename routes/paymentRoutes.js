import express from 'express';
import {
  createOrder,
  verifyPayment,
  getPaymentDetails
} from '../controllers/paymentController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/create-order')
  .post(protect, createOrder);

router.route('/verify')
  .post(protect, verifyPayment);

router.route('/booking/:id')
  .get(protect, getPaymentDetails);

export default router;