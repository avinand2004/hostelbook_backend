import express from 'express';
import {
  getHostels,
  getHostelById,
  createHostel,
  updateHostel,
  deleteHostel,
  getMyHostels,
  getCities
} from '../controllers/hostelController.js';
import { protect, owner } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(getHostels)
  .post(protect, owner, createHostel);

router.route('/cities')
  .get(getCities);

router.route('/owner/my-hostels')
  .get(protect, owner, getMyHostels);

router.route('/:id')
  .get(getHostelById)
  .put(protect, owner, updateHostel)
  .delete(protect, owner, deleteHostel);

export default router;