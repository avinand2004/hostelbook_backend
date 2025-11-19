import express from 'express';
import {
  createReview,
  getHostelReviews,
  getMyReviews,
  deleteReview,
  getAllReviews,
  replyToReview,
  getOwnerReviews
} from '../controllers/reviewController.js';
import { protect, admin, owner } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, createReview)
  .get(protect, admin, getAllReviews);

router.route('/my-reviews')
  .get(protect, getMyReviews);

router.route('/owner/reviews')
  .get(protect, owner, getOwnerReviews);

router.route('/hostel/:hostelId')
  .get(getHostelReviews);

router.route('/:id')
  .delete(protect, deleteReview);

router.route('/:id/reply')
  .post(protect, owner, replyToReview);

export default router;
