import asyncHandler from 'express-async-handler';
import Review from '../models/reviewModel.js';
import Booking from '../models/bookingModel.js';
import Hostel from '../models/hostelModel.js';

// @desc    Create a new review
// @route   POST /api/reviews
// @access  Private
export const createReview = asyncHandler(async (req, res) => {
  const { hostelId, bookingId, rating, comment, cleanliness, facilities, location, valueForMoney } = req.body;

  // Check if booking exists and belongs to user
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.student.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to review this booking');
  }

  // Check if booking is confirmed
  if (booking.status !== 'confirmed') {
    res.status(400);
    throw new Error('Can only review confirmed bookings');
  }

  // Check if user already reviewed this hostel
  const existingReview = await Review.findOne({ hostel: hostelId, user: req.user._id });
  if (existingReview) {
    res.status(400);
    throw new Error('You have already reviewed this hostel');
  }

  const review = await Review.create({
    hostel: hostelId,
    user: req.user._id,
    booking: bookingId,
    rating,
    comment,
    cleanliness,
    facilities,
    location,
    valueForMoney,
    isVerified: true // Auto-verify since booking is confirmed
  });

  // Mark booking as reviewed
  await Booking.findByIdAndUpdate(bookingId, { hasReview: true });

  const populatedReview = await Review.findById(review._id)
    .populate('user', 'name')
    .populate('hostel', 'name');

  res.status(201).json(populatedReview);
});

// @desc    Get reviews for a hostel
// @route   GET /api/reviews/hostel/:hostelId
// @access  Public
export const getHostelReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ hostel: req.params.hostelId })
    .populate('user', 'name')
    .sort({ createdAt: -1 });

  // Calculate average ratings
  const totalReviews = reviews.length;
  if (totalReviews > 0) {
    const avgRating = reviews.reduce((acc, review) => acc + review.rating, 0) / totalReviews;
    const avgCleanliness = reviews.filter(r => r.cleanliness).reduce((acc, r) => acc + r.cleanliness, 0) / reviews.filter(r => r.cleanliness).length || 0;
    const avgFacilities = reviews.filter(r => r.facilities).reduce((acc, r) => acc + r.facilities, 0) / reviews.filter(r => r.facilities).length || 0;
    const avgLocation = reviews.filter(r => r.location).reduce((acc, r) => acc + r.location, 0) / reviews.filter(r => r.location).length || 0;
    const avgValueForMoney = reviews.filter(r => r.valueForMoney).reduce((acc, r) => acc + r.valueForMoney, 0) / reviews.filter(r => r.valueForMoney).length || 0;

    res.json({
      reviews,
      stats: {
        totalReviews,
        avgRating: avgRating.toFixed(1),
        avgCleanliness: avgCleanliness.toFixed(1),
        avgFacilities: avgFacilities.toFixed(1),
        avgLocation: avgLocation.toFixed(1),
        avgValueForMoney: avgValueForMoney.toFixed(1)
      }
    });
  } else {
    res.json({ reviews: [], stats: { totalReviews: 0 } });
  }
});

// @desc    Get user's reviews
// @route   GET /api/reviews/my-reviews
// @access  Private
export const getMyReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ user: req.user._id })
    .populate('hostel', 'name city images')
    .sort({ createdAt: -1 });

  res.json(reviews);
});

// Update review functionality removed - students can only create and delete reviews

// @desc    Delete a review
// @route   DELETE /api/reviews/:id
// @access  Private
export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    res.status(404);
    throw new Error('Review not found');
  }

  // Check if user owns this review or is admin
  if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to delete this review');
  }

  await review.deleteOne();
  res.json({ message: 'Review removed' });
});

// @desc    Get all reviews (Admin)
// @route   GET /api/reviews
// @access  Private/Admin
export const getAllReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({})
    .populate('user', 'name email')
    .populate('hostel', 'name city')
    .populate('repliedBy', 'name')
    .sort({ createdAt: -1 });

  res.json(reviews);
});

// @desc    Reply to a review (Owner)
// @route   POST /api/reviews/:id/reply
// @access  Private/Owner
export const replyToReview = asyncHandler(async (req, res) => {
  const { reply } = req.body;

  if (!reply || reply.trim().length === 0) {
    res.status(400);
    throw new Error('Reply text is required');
  }

  const review = await Review.findById(req.params.id).populate('hostel');

  if (!review) {
    res.status(404);
    throw new Error('Review not found');
  }

  // Check if user is the owner of the hostel
  const hostel = await Hostel.findById(review.hostel._id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  if (hostel.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to reply to this review');
  }

  // Update review with reply
  review.reply = reply;
  review.repliedAt = Date.now();
  review.repliedBy = req.user._id;

  await review.save();

  const updatedReview = await Review.findById(review._id)
    .populate('user', 'name email')
    .populate('hostel', 'name city')
    .populate('repliedBy', 'name');

  res.json(updatedReview);
});

// @desc    Get reviews for owner's hostels
// @route   GET /api/reviews/owner/reviews
// @access  Private/Owner
export const getOwnerReviews = asyncHandler(async (req, res) => {
  // Find all hostels owned by the user
  const hostels = await Hostel.find({ owner: req.user._id });
  const hostelIds = hostels.map(h => h._id);

  // Find all reviews for these hostels
  const reviews = await Review.find({ hostel: { $in: hostelIds } })
    .populate('user', 'name email')
    .populate('hostel', 'name city')
    .populate('repliedBy', 'name')
    .sort({ createdAt: -1 });

  res.json(reviews);
});
