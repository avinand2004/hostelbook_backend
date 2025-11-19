import asyncHandler from 'express-async-handler';
import Transaction from '../models/transactionModel.js';
import Booking from '../models/bookingModel.js';

// @desc    Create a new transaction
// @route   POST /api/transactions
// @access  Private
export const createTransaction = asyncHandler(async (req, res) => {
  const { bookingId, amount, paymentType, paymentMethod, razorpayOrderId, description } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  const transaction = await Transaction.create({
    booking: bookingId,
    user: req.user._id,
    hostel: booking.hostel,
    amount,
    paymentType,
    paymentMethod,
    razorpayOrderId,
    description,
    transactionId: `TXN${Date.now()}${Math.random().toString(36).substr(2, 9).toUpperCase()}`
  });

  res.status(201).json(transaction);
});

// @desc    Verify and update transaction
// @route   PUT /api/transactions/:id/verify
// @access  Private
export const verifyTransaction = asyncHandler(async (req, res) => {
  const { razorpayPaymentId, razorpaySignature } = req.body;

  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    res.status(404);
    throw new Error('Transaction not found');
  }

  transaction.razorpayPaymentId = razorpayPaymentId;
  transaction.razorpaySignature = razorpaySignature;
  transaction.status = 'completed';

  const updatedTransaction = await transaction.save();

  // Update booking payment status
  const booking = await Booking.findById(transaction.booking);
  if (booking) {
    if (transaction.paymentType === 'advance') {
      booking.paymentStatus = 'partial';
    } else if (transaction.paymentType === 'full') {
      booking.paymentStatus = 'paid';
    } else if (transaction.paymentType === 'monthly') {
      booking.paidMonths += 1;
      booking.paymentStatus = booking.paidMonths >= booking.duration ? 'paid' : 'partial';
    }
    await booking.save();
  }

  res.json(updatedTransaction);
});

// @desc    Get all transactions for a user
// @route   GET /api/transactions/my-transactions
// @access  Private
export const getMyTransactions = asyncHandler(async (req, res) => {
  const transactions = await Transaction.find({ user: req.user._id })
    .populate('hostel', 'name city')
    .populate('booking', 'checkIn checkOut status')
    .sort({ createdAt: -1 });

  res.json(transactions);
});

// @desc    Get transaction by ID
// @route   GET /api/transactions/:id
// @access  Private
export const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id)
    .populate('user', 'name email')
    .populate('hostel', 'name city address')
    .populate('booking');

  if (!transaction) {
    res.status(404);
    throw new Error('Transaction not found');
  }

  // Check if user owns this transaction or is admin/owner
  if (transaction.user._id.toString() !== req.user._id.toString() && 
      req.user.role !== 'admin' && req.user.role !== 'owner') {
    res.status(403);
    throw new Error('Not authorized to view this transaction');
  }

  res.json(transaction);
});

// @desc    Get all transactions for a booking
// @route   GET /api/transactions/booking/:bookingId
// @access  Private
export const getTransactionsByBooking = asyncHandler(async (req, res) => {
  const transactions = await Transaction.find({ booking: req.params.bookingId })
    .populate('user', 'name email')
    .sort({ createdAt: -1 });

  res.json(transactions);
});

// @desc    Get all transactions (Admin/Owner)
// @route   GET /api/transactions
// @access  Private/Admin/Owner
export const getAllTransactions = asyncHandler(async (req, res) => {
  const pageSize = 20;
  const page = Number(req.query.pageNumber) || 1;

  const count = await Transaction.countDocuments({});
  const transactions = await Transaction.find({})
    .populate('user', 'name email')
    .populate('hostel', 'name city')
    .populate('booking', 'checkIn checkOut')
    .sort({ createdAt: -1 })
    .limit(pageSize)
    .skip(pageSize * (page - 1));

  res.json({ transactions, page, pages: Math.ceil(count / pageSize) });
});
