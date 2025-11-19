import asyncHandler from 'express-async-handler';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import Booking from '../models/bookingModel.js';
import Transaction from '../models/transactionModel.js';

let razorpayInstance = null;

const getRazorpay = () => {
  if (!razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error('Razorpay credentials are missing. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET');
    }

    try {
      razorpayInstance = new Razorpay({
        key_id: keyId,
        key_secret: keySecret,
      });
    } catch (error) {
      throw error;
    }
  }
  
  return razorpayInstance;
};

// @desc    Create Razorpay order
// @route   POST /api/payments/create-order
// @access  Private
const createOrder = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findById(bookingId)
    .populate('student', 'name email')
    .populate('hostel', 'name');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user owns this booking
  if (booking.student._id.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error('Not authorized to pay for this booking');
  }

  if (booking.status !== 'confirmed') {
    res.status(400);
    throw new Error('Booking must be confirmed before payment');
  }

  if (booking.paymentStatus === 'paid') {
    res.status(400);
    throw new Error('Payment already completed');
  }

  // Calculate payment amount based on paid months
  let paymentAmount;
  let paymentType;
  
  if (booking.paidMonths === 0) {
    // First payment: Advance + 1 month rent
    paymentAmount = booking.advanceAmount + booking.monthlyAmount;
    paymentType = 'First Payment (Advance + 1 Month)';
  } else if (booking.paidMonths < booking.duration) {
    // Subsequent payments: Only monthly rent
    paymentAmount = booking.monthlyAmount;
    paymentType = `Month ${booking.paidMonths + 1} Payment`;
  } else {
    res.status(400);
    throw new Error('All payments completed');
  }

  // Real Razorpay integration
  const options = {
    amount: paymentAmount * 100, // amount in paise
    currency: 'INR',
    receipt: `booking_${booking._id}_month_${booking.paidMonths + 1}`,
    notes: {
      bookingId: booking._id.toString(),
      studentId: booking.student._id.toString(),
      hostelName: booking.hostel.name,
      paymentType: paymentType,
      monthNumber: booking.paidMonths + 1,
    },
  };

  try {
    const razorpay = getRazorpay();
    const order = await razorpay.orders.create(options);
    
    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: process.env.RAZORPAY_KEY_ID,
      booking: {
        _id: booking._id,
        paymentAmount: paymentAmount,
        paymentType: paymentType,
        monthNumber: booking.paidMonths + 1,
        totalDuration: booking.duration,
        hostelName: booking.hostel.name,
        studentName: booking.student.name,
      },
    });
  } catch (error) {
    if (error.statusCode === 401) {
      res.status(500);
      throw new Error('Razorpay authentication failed. Please check your API credentials.');
    } else if (error.statusCode === 400) {
      res.status(500);
      throw new Error('Invalid payment order data. Please check the booking details.');
    } else {
      res.status(500);
      throw new Error(`Failed to create payment order: ${error.message || 'Unknown error'}`);
    }
  }
});

// @desc    Verify payment
// @route   POST /api/payments/verify
// @access  Private
const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, bookingId } = req.body;

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    res.status(400);
    throw new Error('Missing payment details');
  }

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user owns this booking
  if (booking.student.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error('Not authorized');
  }

  // Real Razorpay verification
  const body = razorpayOrderId + '|' + razorpayPaymentId;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body.toString())
    .digest('hex');

  if (expectedSignature !== razorpaySignature) {
    res.status(400);
    throw new Error('Invalid payment signature');
  }

  // Calculate payment amount
  let paymentAmount;
  let paymentType;
  
  if (booking.paidMonths === 0) {
    paymentAmount = booking.advanceAmount + booking.monthlyAmount;
    paymentType = 'advance';
  } else {
    paymentAmount = booking.monthlyAmount;
    paymentType = 'monthly';
  }

  // Update booking payment status
  booking.paidMonths += 1;
  
  // Update booking status to confirmed on first payment
  if (booking.paidMonths === 1 && booking.status === 'pending') {
    booking.status = 'confirmed';
  }
  
  // Update payment status based on paid months
  if (booking.paidMonths >= booking.duration) {
    booking.paymentStatus = 'paid';
  } else {
    booking.paymentStatus = 'partial';
  }
  
  // Store Razorpay IDs
  booking.razorpayPaymentId = razorpayPaymentId;
  booking.razorpayOrderId = razorpayOrderId;
  
  // Store payment details
  if (!booking.paymentDetails) {
    booking.paymentDetails = {};
  }
  
  booking.paymentDetails[`month_${booking.paidMonths}`] = {
    razorpayOrderId: razorpayOrderId,
    razorpayPaymentId: razorpayPaymentId,
    razorpaySignature: razorpaySignature,
    paidAt: new Date(),
  };

  const updatedBooking = await booking.save();

  // Populate hostel for transaction creation
  const populatedBooking = await Booking.findById(booking._id).populate('hostel', 'name');

  // Create transaction record automatically
  try {
    const transaction = await Transaction.create({
      user: booking.student,
      hostel: booking.hostel,
      booking: booking._id,
      amount: paymentAmount,
      paymentType: paymentType,
      paymentMethod: 'razorpay',
      status: 'completed',
      transactionId: `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      razorpayPaymentId: razorpayPaymentId,
      razorpayOrderId: razorpayOrderId,
      razorpaySignature: razorpaySignature,
      description: `Payment for ${populatedBooking.hostel.name} - Month ${booking.paidMonths}`
    });
    
    console.log('✅ Transaction created automatically:', transaction.transactionId);
  } catch (error) {
    console.error('❌ Error creating transaction:', error.message);
    // Don't fail the payment if transaction creation fails
  }

  res.json({
    success: true,
    message: 'Payment verified and transaction created successfully',
    booking: updatedBooking,
    paidMonths: booking.paidMonths,
    remainingMonths: booking.duration - booking.paidMonths,
  });
});

// @desc    Get payment details
// @route   GET /api/payments/booking/:id
// @access  Private
const getPaymentDetails = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('student', 'name email')
    .populate('hostel', 'name');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check if user is authorized to view payment details
  const isStudent = booking.student._id.toString() === req.user._id.toString();
  const isOwner = booking.hostel.owner.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isStudent && !isOwner && !isAdmin) {
    res.status(401);
    throw new Error('Not authorized to view payment details');
  }

  res.json({
    bookingId: booking._id,
    totalAmount: booking.totalAmount,
    paymentStatus: booking.paymentStatus,
    paymentDetails: booking.paymentDetails,
    hostelName: booking.hostel.name,
    studentName: booking.student.name,
  });
});

export { createOrder, verifyPayment, getPaymentDetails };