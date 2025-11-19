import multer from 'multer';
import { getCloudinaryInstance, isCloudinaryConfigured } from '../config/cloudinary.js';
import { Readable } from 'stream';

// Configure multer for memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  // Check if file is an image
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// Upload single image to Cloudinary
export const uploadToCloudinary = (buffer, folder = 'hostelfinder') => {
  return new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured()) {
      reject(new Error('Cloudinary is not properly configured'));
      return;
    }

    const cloudinary = getCloudinaryInstance();
    if (!cloudinary) {
      reject(new Error('Failed to get Cloudinary instance'));
      return;
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' },
          { format: 'auto' }
        ]
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    const stream = Readable.from(buffer);
    stream.pipe(uploadStream);
  });
};

// Delete image from Cloudinary
export const deleteFromCloudinary = (publicId) => {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary is not properly configured');
  }

  const cloudinary = getCloudinaryInstance();
  if (!cloudinary) {
    throw new Error('Failed to get Cloudinary instance');
  }

  return cloudinary.uploader.destroy(publicId);
};

// Upload multiple images
export const uploadMultipleToCloudinary = async (files, folder = 'hostelfinder') => {
  const uploadPromises = files.map(file => uploadToCloudinary(file.buffer, folder));
  return Promise.all(uploadPromises);
};