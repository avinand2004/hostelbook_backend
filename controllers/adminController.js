import asyncHandler from 'express-async-handler';
import User from '../models/userModel.js';
import Hostel from '../models/hostelModel.js';
import Booking from '../models/bookingModel.js';
import Review from '../models/reviewModel.js';
import Transaction from '../models/transactionModel.js';

// @desc    Get admin dashboard statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
const getAdminStats = asyncHandler(async (req, res) => {
  // Get counts
  const totalUsers = await User.countDocuments();
  const totalHostels = await Hostel.countDocuments();
  const totalBookings = await Booking.countDocuments();
  const totalReviews = await Review.countDocuments();

  // Get booking stats
  const activeBookings = await Booking.countDocuments({ status: 'confirmed' });
  const pendingBookings = await Booking.countDocuments({ status: 'pending' });
  const confirmedBookings = await Booking.countDocuments({ status: 'confirmed' });
  const rejectedBookings = await Booking.countDocuments({ status: 'rejected' });

  // Get revenue from completed transactions
  const completedTransactions = await Transaction.find({ status: 'completed' });
  const totalRevenue = completedTransactions.reduce((sum, t) => sum + t.amount, 0);

  // Get average rating
  const reviews = await Review.find();
  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : 0;

  // Get new users this month
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  
  const newUsersThisMonth = await User.countDocuments({
    createdAt: { $gte: startOfMonth }
  });

  const newHostelsThisMonth = await Hostel.countDocuments({
    createdAt: { $gte: startOfMonth }
  });

  res.json({
    totalUsers,
    totalHostels,
    totalBookings,
    totalReviews,
    totalRevenue,
    activeBookings,
    pendingBookings,
    confirmedBookings,
    rejectedBookings,
    averageRating: parseFloat(averageRating),
    newUsersThisMonth,
    newHostelsThisMonth
  });
});

// @desc    Manually trigger document cleanup
// @route   POST /api/admin/cleanup-documents
// @access  Private/Admin
const cleanupExpiredDocuments = asyncHandler(async (req, res) => {
  const { deleteExpiredUserDocuments } = await import('../utils/documentCleanup.js');
  const result = await deleteExpiredUserDocuments();
  
  res.json({
    success: result.success,
    message: result.message || result.error
  });
});

export { getAdminStats, cleanupExpiredDocuments };
