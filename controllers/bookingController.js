import asyncHandler from 'express-async-handler';
import Booking from '../models/bookingModel.js';
import Hostel from '../models/hostelModel.js';

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Private/Student
const createBooking = asyncHandler(async (req, res) => {
  const { hostelId, checkIn, checkOut, duration, notes } = req.body;

  const hostel = await Hostel.findById(hostelId);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  if (hostel.availableRooms <= 0) {
    res.status(400);
    throw new Error('No rooms available');
  }

  const monthlyAmount = hostel.price;
  const advanceAmount = hostel.advanceAmount || 0;
  const totalAmount = advanceAmount + (hostel.price * duration);

  const booking = new Booking({
    student: req.user._id,
    hostel: hostelId,
    checkIn,
    checkOut,
    duration,
    totalAmount,
    advanceAmount,
    monthlyAmount,
    paidMonths: 0,
    notes
  });

  const createdBooking = await booking.save();
  const populatedBooking = await Booking.findById(createdBooking._id)
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price advanceAmount owner');

  res.status(201).json(populatedBooking);
});

// @desc    Get user bookings
// @route   GET /api/bookings/my-bookings
// @access  Private/Student
const getMyBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ student: req.user._id })
    .populate('hostel', 'name city address price images')
    .sort({ createdAt: -1 });

  res.json(bookings);
});

// @desc    Get bookings for owner's hostels
// @route   GET /api/bookings/owner/bookings
// @access  Private/Owner
const getOwnerBookings = asyncHandler(async (req, res) => {
  // Get all hostels owned by the user
  const hostels = await Hostel.find({ owner: req.user._id });
  const hostelIds = hostels.map(hostel => hostel._id);

  const bookings = await Booking.find({ hostel: { $in: hostelIds } })
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price')
    .sort({ createdAt: -1 });

  res.json(bookings);
});

// @desc    Get all bookings (Admin only)
// @route   GET /api/bookings
// @access  Private/Admin
const getAllBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({})
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price owner')
    .sort({ createdAt: -1 });

  res.json(bookings);
});

// @desc    Get single booking
// @route   GET /api/bookings/:id
// @access  Private
const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price owner');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user is authorized to view this booking
  const isStudent = booking.student._id.toString() === req.user._id.toString();
  const isOwner = booking.hostel.owner.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isStudent && !isOwner && !isAdmin) {
    res.status(401);
    throw new Error('Not authorized to view this booking');
  }

  res.json(booking);
});

// @desc    Update booking status
// @route   PUT /api/bookings/:id/status
// @access  Private/Owner
const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status, rejectionReason } = req.body;
  const booking = await Booking.findById(req.params.id)
    .populate('hostel', 'owner availableRooms');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user owns the hostel or is admin
  const isOwner = booking.hostel.owner.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    res.status(401);
    throw new Error('Not authorized to update this booking');
  }

  // Store old status before updating
  const oldStatus = booking.status;

  // Update booking status
  booking.status = status;
  if (status === 'rejected' && rejectionReason) {
    booking.rejectionReason = rejectionReason;
  }

  // Update hostel availability based on status change
  if (status === 'confirmed' && oldStatus !== 'confirmed') {
    // Booking is being confirmed, decrease available rooms
    const hostel = await Hostel.findById(booking.hostel._id);
    if (hostel.availableRooms <= 0) {
      res.status(400);
      throw new Error('No rooms available');
    }
    hostel.availableRooms -= 1;
    await hostel.save();
  } else if (oldStatus === 'confirmed' && status !== 'confirmed') {
    // Booking was confirmed but now being changed, increase available rooms
    const hostel = await Hostel.findById(booking.hostel._id);
    hostel.availableRooms += 1;
    await hostel.save();
  }

  const updatedBooking = await booking.save();
  const populatedBooking = await Booking.findById(updatedBooking._id)
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price');

  res.json(populatedBooking);
});

// @desc    Cancel booking
// @route   PUT /api/bookings/:id/cancel
// @access  Private/Student
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user owns this booking
  if (booking.student.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error('Not authorized to cancel this booking');
  }

  if (booking.status === 'cancelled') {
    res.status(400);
    throw new Error('Booking is already cancelled');
  }

  // Update hostel availability if booking was confirmed
  if (booking.status === 'confirmed') {
    const hostel = await Hostel.findById(booking.hostel);
    hostel.availableRooms += 1;
    await hostel.save();
  }

  booking.status = 'cancelled';
  const updatedBooking = await booking.save();

  const populatedBooking = await Booking.findById(updatedBooking._id)
    .populate('student', 'name email phone')
    .populate('hostel', 'name city address price');

  res.json(populatedBooking);
});

// @desc    Get booking statistics (Admin only)
// @route   GET /api/bookings/stats
// @access  Private/Admin
const getBookingStats = asyncHandler(async (req, res) => {
  const totalBookings = await Booking.countDocuments();
  const pendingBookings = await Booking.countDocuments({ status: 'pending' });
  const confirmedBookings = await Booking.countDocuments({ status: 'confirmed' });
  const cancelledBookings = await Booking.countDocuments({ status: 'cancelled' });
  const rejectedBookings = await Booking.countDocuments({ status: 'rejected' });

  // Calculate total revenue from confirmed bookings
  const revenueResult = await Booking.aggregate([
    { $match: { status: 'confirmed', paymentStatus: 'paid' } },
    { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
  ]);

  const totalRevenue = revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0;

  res.json({
    totalBookings,
    pendingBookings,
    confirmedBookings,
    cancelledBookings,
    rejectedBookings,
    totalRevenue
  });
});

export {
  createBooking,
  getMyBookings,
  getOwnerBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  cancelBooking,
  getBookingStats
};