import { v2 as cloudinary } from 'cloudinary';
let cloudinaryInstance = null;
let isConfigured = false;

const isValidConfig = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  return cloudName && 
         apiKey && 
         apiSecret && 
         cloudName !== 'your_actual_cloud_name_here' &&
         apiKey !== 'your_actual_api_key_here' &&
         apiSecret !== 'your_actual_api_secret_here';
};

const getCloudinary = () => {
  if (!isConfigured) {
    if (!isValidConfig()) {
      console.warn('Cloudinary environment variables are missing or using placeholder values.');
      console.warn('Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET');
      console.warn('Image upload will use mock mode for testing.');
      return null;
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    cloudinaryInstance = cloudinary;
    isConfigured = true;
  }
  
  return cloudinaryInstance;
};

// Check if Cloudinary is properly configured
export const isCloudinaryConfigured = () => {
  return isValidConfig();
};

// Get Cloudinary instance (returns null if not configured)
export const getCloudinaryInstance = () => {
  return getCloudinary();
};

// For backward compatibility - returns configured instance or throws error
export default new Proxy({}, {
  get(target, prop) {
    const instance = getCloudinary();
    if (!instance) {
      throw new Error('Cloudinary is not properly configured. Please check your environment variables.');
    }
    return instance[prop];
  }
});