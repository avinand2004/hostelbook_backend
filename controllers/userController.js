import asyncHandler from 'express-async-handler';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/uploadUtils.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @desc    Register new user
// @route   POST /api/users/register
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please add all fields');
  }

  // Check if user exists
  const userExists = await User.findOne({ email });

  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  // Create user
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role: role || 'student',
  });

  if (user) {
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    });
  } else {
    res.status(400);
    throw new Error('Invalid user data');
  }
});

// @desc    Authenticate user
// @route   POST /api/users/login
// @access  Public
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Check for user email
  const user = await User.findOne({ email });

  if (user && (await bcrypt.compare(password, user.password))) {
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      token: generateToken(user._id),
    });
  } else {
    res.status(400);
    throw new Error('Invalid credentials');
  }
});

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  
  if (user) {
    res.json(user);
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (user) {
    // Basic info
    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;
    user.phone = req.body.phone || user.phone;
    user.address = req.body.address || user.address;
    user.bio = req.body.bio !== undefined ? req.body.bio : user.bio;
    user.dateOfBirth = req.body.dateOfBirth || user.dateOfBirth;
    user.gender = req.body.gender !== undefined ? req.body.gender : user.gender;
    user.city = req.body.city !== undefined ? req.body.city : user.city;
    user.state = req.body.state !== undefined ? req.body.state : user.state;
    user.pincode = req.body.pincode !== undefined ? req.body.pincode : user.pincode;

    // Emergency contact
    if (req.body.emergencyContact) {
      user.emergencyContact = {
        name: req.body.emergencyContact.name || user.emergencyContact.name,
        phone: req.body.emergencyContact.phone || user.emergencyContact.phone,
        relation: req.body.emergencyContact.relation || user.emergencyContact.relation
      };
    }

    // Student specific fields
    if (user.role === 'student') {
      user.college = req.body.college !== undefined ? req.body.college : user.college;
      user.course = req.body.course !== undefined ? req.body.course : user.course;
      user.year = req.body.year !== undefined ? req.body.year : user.year;
    }

    // Owner specific fields
    if (user.role === 'owner') {
      user.businessName = req.body.businessName !== undefined ? req.body.businessName : user.businessName;
      user.businessAddress = req.body.businessAddress !== undefined ? req.body.businessAddress : user.businessAddress;
      user.gstNumber = req.body.gstNumber !== undefined ? req.body.gstNumber : user.gstNumber;
    }

    // Password update
    if (req.body.password) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
    }

    const updatedUser = await user.save();

    // Return user without password
    const userResponse = updatedUser.toObject();
    delete userResponse.password;

    res.json({
      ...userResponse,
      token: generateToken(updatedUser._id),
    });
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Get all users (Admin only)
// @route   GET /api/users
// @access  Private/Admin
const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ role: { $ne: 'admin' } }).select('-password');
  res.json(users);
});

// @desc    Delete user (Admin only)
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (user) {
    await User.deleteOne({ _id: user._id });
    res.json({ message: 'User removed' });
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Get user by ID (Admin only)
// @route   GET /api/users/:id
// @access  Private/Admin
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');

  if (user) {
    res.json(user);
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Update user (Admin only)
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (user) {
    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;
    user.role = req.body.role || user.role;
    user.phone = req.body.phone || user.phone;
    user.address = req.body.address || user.address;

    const updatedUser = await user.save();

    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      phone: updatedUser.phone,
      address: updatedUser.address,
    });
  } else {
    res.status(404);
    throw new Error('User not found');
  }
});

// @desc    Upload profile image
// @route   POST /api/users/profile/image
// @access  Private
const uploadProfileImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Check if Cloudinary is properly configured
  if (!isCloudinaryConfigured()) {
    // Mock response for testing
    const mockImageUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&size=200&background=random`;
    
    user.profileImage = {
      url: mockImageUrl,
      publicId: `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    await user.save();

    res.json({
      success: true,
      data: {
        url: mockImageUrl,
        publicId: user.profileImage.publicId
      },
      message: 'Mock upload - Cloudinary not configured. Using avatar placeholder.'
    });
    return;
  }

  try {
    // Delete old image if exists
    if (user.profileImage && user.profileImage.publicId && !user.profileImage.publicId.startsWith('mock_')) {
      await deleteFromCloudinary(user.profileImage.publicId);
    }

    // Upload new image
    const result = await uploadToCloudinary(req.file.buffer, 'hostelfinder/profiles');
    
    user.profileImage = {
      url: result.secure_url,
      publicId: result.public_id
    };

    await user.save();

    res.json({
      success: true,
      data: {
        url: result.secure_url,
        publicId: result.public_id
      }
    });
  } catch (error) {
    res.status(500);
    throw new Error('Failed to upload profile image');
  }
});

// @desc    Delete profile image
// @route   DELETE /api/users/profile/image
// @access  Private
const deleteProfileImage = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (!user.profileImage || !user.profileImage.publicId) {
    res.status(400);
    throw new Error('No profile image to delete');
  }

  // Check if it's a mock image
  if (user.profileImage.publicId.startsWith('mock_')) {
    user.profileImage = {
      url: '',
      publicId: ''
    };
    await user.save();

    res.json({
      success: true,
      message: 'Mock profile image deleted successfully'
    });
    return;
  }

  // Check if Cloudinary is properly configured
  if (!isCloudinaryConfigured()) {
    user.profileImage = {
      url: '',
      publicId: ''
    };
    await user.save();

    res.json({
      success: true,
      message: 'Profile image deleted successfully'
    });
    return;
  }

  try {
    await deleteFromCloudinary(user.profileImage.publicId);
    
    user.profileImage = {
      url: '',
      publicId: ''
    };
    await user.save();

    res.json({
      success: true,
      message: 'Profile image deleted successfully'
    });
  } catch (error) {
    res.status(500);
    throw new Error('Failed to delete profile image');
  }
});

export {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  uploadProfileImage,
  deleteProfileImage,
  getUsers,
  deleteUser,
  getUserById,
  updateUser,
};