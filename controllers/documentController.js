import asyncHandler from 'express-async-handler';
import User from '../models/userModel.js';

// @desc    Upload documents
// @route   POST /api/documents/upload
// @access  Private
export const uploadDocuments = asyncHandler(async (req, res) => {
  const { studentId, bonafide, govtId, propertyProof } = req.body;

  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Initialize documents object if it doesn't exist
  if (!user.documents) {
    user.documents = {};
  }

  // Update documents based on user role
  if (user.role === 'student') {
    if (studentId) {
      user.documents.studentId = {
        url: studentId.url,
        publicId: studentId.publicId,
        uploadedAt: new Date()
      };
    }
    if (bonafide) {
      user.documents.bonafide = {
        url: bonafide.url,
        publicId: bonafide.publicId,
        uploadedAt: new Date()
      };
    }
    if (govtId) {
      user.documents.govtId = {
        url: govtId.url,
        publicId: govtId.publicId,
        uploadedAt: new Date()
      };
    }
  } else if (user.role === 'owner') {
    if (govtId) {
      user.documents.govtId = {
        url: govtId.url,
        publicId: govtId.publicId,
        uploadedAt: new Date()
      };
    }
    if (propertyProof) {
      user.documents.propertyProof = {
        url: propertyProof.url,
        publicId: propertyProof.publicId,
        uploadedAt: new Date()
      };
    }
  }

  // Update verification status
  user.verificationStatus = 'submitted';

  await user.save();

  res.json({
    message: 'Documents uploaded successfully',
    verificationStatus: user.verificationStatus,
    documents: user.documents
  });
});

// @desc    Get user documents
// @route   GET /api/documents/my-documents
// @access  Private
export const getMyDocuments = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('documents verificationStatus verificationNotes');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.json({
    documents: user.documents || {},
    verificationStatus: user.verificationStatus,
    verificationNotes: user.verificationNotes
  });
});

// @desc    Get all pending verifications (Admin)
// @route   GET /api/documents/pending
// @access  Private/Admin
export const getPendingVerifications = asyncHandler(async (req, res) => {
  const users = await User.find({ verificationStatus: 'submitted' })
    .select('name email role documents verificationStatus createdAt')
    .sort({ createdAt: -1 });

  res.json(users);
});

// @desc    Get all verifications (Admin)
// @route   GET /api/documents/all
// @access  Private/Admin
export const getAllVerifications = asyncHandler(async (req, res) => {
  const users = await User.find({ verificationStatus: { $ne: 'pending' } })
    .select('name email role documents verificationStatus verificationNotes verifiedAt verifiedBy')
    .populate('verifiedBy', 'name')
    .sort({ updatedAt: -1 });

  res.json(users);
});

// @desc    Approve user verification (Admin)
// @route   PUT /api/documents/approve/:id
// @access  Private/Admin
export const approveVerification = asyncHandler(async (req, res) => {
  const { notes } = req.body;

  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (user.verificationStatus !== 'submitted') {
    res.status(400);
    throw new Error('User has not submitted documents for verification');
  }

  user.verificationStatus = 'approved';
  user.verificationNotes = notes || 'Documents verified and approved';
  user.verifiedAt = new Date();
  user.verifiedBy = req.user._id;

  await user.save();

  // TODO: Send email notification to user about approval

  res.json({
    message: 'User verification approved successfully',
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      verificationStatus: user.verificationStatus,
      verificationNotes: user.verificationNotes
    }
  });
});

// @desc    Reject user verification (Admin)
// @route   PUT /api/documents/reject/:id
// @access  Private/Admin
export const rejectVerification = asyncHandler(async (req, res) => {
  const { notes } = req.body;

  if (!notes || notes.trim().length === 0) {
    res.status(400);
    throw new Error('Rejection reason is required');
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (user.verificationStatus !== 'submitted') {
    res.status(400);
    throw new Error('User has not submitted documents for verification');
  }

  user.verificationStatus = 'rejected';
  user.verificationNotes = notes;
  user.verifiedAt = new Date();
  user.verifiedBy = req.user._id;

  await user.save();

  // TODO: Send email notification to user about rejection

  res.json({
    message: 'User verification rejected',
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      verificationStatus: user.verificationStatus,
      verificationNotes: user.verificationNotes
    }
  });
});

// @desc    Get user verification status
// @route   GET /api/documents/status/:id
// @access  Private/Admin
export const getUserVerificationStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select('name email role documents verificationStatus verificationNotes verifiedAt')
    .populate('verifiedBy', 'name');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.json(user);
});

// @desc    Get student documents (for owners viewing their booking students)
// @route   GET /api/documents/student/:id
// @access  Private/Owner
export const getStudentDocuments = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select('name email role documents verificationStatus verificationNotes');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Only allow viewing student documents
  if (user.role !== 'student') {
    res.status(403);
    throw new Error('Can only view student documents');
  }

  res.json(user);
});
