import express from 'express';
import {
  createBooking,
  getMyBookings,
  getOwnerBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  cancelBooking,
  getBookingStats
} from '../controllers/bookingController.js';
import { protect, admin, owner } from '../middleware/authMiddleware.js';

const router = express.Router();

// Specific routes must come before parameterized routes
router.route('/my-bookings')
  .get(protect, getMyBookings);

router.route('/owner/bookings')
  .get(protect, owner, getOwnerBookings);

router.route('/stats')
  .get(protect, admin, getBookingStats);

router.route('/')
  .post(protect, createBooking)
  .get(protect, admin, getAllBookings);

router.route('/:id')
  .get(protect, getBookingById);

router.route('/:id/status')
  .put(protect, owner, updateBookingStatus);

router.route('/:id/cancel')
  .put(protect, cancelBooking);

export default router;