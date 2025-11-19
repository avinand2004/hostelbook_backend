import express from 'express';
import {
  createTransaction,
  verifyTransaction,
  getMyTransactions,
  getTransactionById,
  getTransactionsByBooking,
  getAllTransactions
} from '../controllers/transactionController.js';
import { protect, admin, adminOrOwner } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, createTransaction)
  .get(protect, adminOrOwner, getAllTransactions);

router.route('/my-transactions')
  .get(protect, getMyTransactions);

router.route('/booking/:bookingId')
  .get(protect, getTransactionsByBooking);

router.route('/:id')
  .get(protect, getTransactionById);

router.route('/:id/verify')
  .put(protect, verifyTransaction);

export default router;
