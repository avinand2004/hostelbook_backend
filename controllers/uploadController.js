import asyncHandler from 'express-async-handler';
import { uploadToCloudinary, uploadMultipleToCloudinary, deleteFromCloudinary } from '../utils/uploadUtils.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';

// @desc    Upload single image
// @route   POST /api/upload/single
// @access  Private
const uploadSingle = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  // Check if Cloudinary is properly configured
  if (!isCloudinaryConfigured()) {
    // Return mock response for testing
    res.json({
      success: true,
      data: {
        url: 'https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=800',
        publicId: `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        width: 800,
        height: 600,
      },
      message: 'Mock upload - Cloudinary not configured. Please set up real Cloudinary credentials for actual image upload.'
    });
    return;
  }

  try {
    const result = await uploadToCloudinary(req.file.buffer, 'hostelfinder/single');
    
    res.json({
      success: true,
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
      },
    });
  } catch (error) {
    res.status(500);
    throw new Error('Failed to upload image');
  }
});

// @desc    Upload multiple images
// @route   POST /api/upload/multiple
// @access  Private
const uploadMultiple = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    res.status(400);
    throw new Error('No files uploaded');
  }

  // Check if Cloudinary is properly configured
  if (!isCloudinaryConfigured()) {
    // Return mock responses for testing
    const mockImages = req.files.map((file, index) => ({
      url: `https://images.pexels.com/photos/${271624 + index}/pexels-photo-${271624 + index}.jpeg?auto=compress&cs=tinysrgb&w=800`,
      publicId: `mock_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
      width: 800,
      height: 600,
    }));

    res.json({
      success: true,
      data: mockImages,
      message: 'Mock upload - Cloudinary not configured. Please set up real Cloudinary credentials for actual image upload.'
    });
    return;
  }

  try {
    const results = await uploadMultipleToCloudinary(req.files, 'hostelfinder/hostels');
    
    const images = results.map(result => ({
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
    }));

    res.json({
      success: true,
      data: images,
    });
  } catch (error) {
    res.status(500);
    throw new Error('Failed to upload images');
  }
});

// @desc    Delete image
// @route   DELETE /api/upload/:publicId
// @access  Private
const deleteImage = asyncHandler(async (req, res) => {
  const { publicId } = req.params;

  if (!publicId) {
    res.status(400);
    throw new Error('Public ID is required');
  }

  // Check if it's a mock image
  if (publicId.startsWith('mock_')) {
    res.json({
      success: true,
      message: 'Mock image deleted successfully',
    });
    return;
  }

  // Check if Cloudinary is properly configured
  if (!isCloudinaryConfigured()) {
    res.json({
      success: true,
      message: 'Mock delete - Cloudinary not configured',
    });
    return;
  }

  try {
    // Replace URL-encoded slashes with actual slashes
    const decodedPublicId = decodeURIComponent(publicId);
    const result = await deleteFromCloudinary(decodedPublicId);

    if (result.result === 'ok') {
      res.json({
        success: true,
        message: 'Image deleted successfully',
      });
    } else {
      res.status(404);
      throw new Error('Image not found');
    }
  } catch (error) {
    res.status(500);
    throw new Error('Failed to delete image');
  }
});

export { uploadSingle, uploadMultiple, deleteImage };