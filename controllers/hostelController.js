import asyncHandler from 'express-async-handler';
import Hostel from '../models/hostelModel.js';

// @desc    Get all hostels with filtering
// @route   GET /api/hostels
// @access  Public
const getHostels = asyncHandler(async (req, res) => {
  const { city, genderType, minPrice, maxPrice, search } = req.query;
  
  let query = { isActive: true };

  if (city) {
    query.city = { $regex: city, $options: 'i' };
  }

  if (genderType) {
    query.genderType = genderType;
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { city: { $regex: search, $options: 'i' } }
    ];
  }

  const hostels = await Hostel.find(query)
    .populate('owner', 'name email phone')
    .sort({ createdAt: -1 });

  res.json(hostels);
});

// @desc    Get single hostel
// @route   GET /api/hostels/:id
// @access  Public
const getHostelById = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id)
    .populate('owner', 'name email phone');

  if (hostel) {
    res.json(hostel);
  } else {
    res.status(404);
    throw new Error('Hostel not found');
  }
});

// @desc    Create a hostel
// @route   POST /api/hostels
// @access  Private/Owner
const createHostel = asyncHandler(async (req, res) => {
  const {
    name,
    city,
    address,
    advanceAmount,
    genderType,
    facilities,
    description,
    images,
    rules,
    roomTypePricing
  } = req.body;

  // Calculate total and available rooms from roomTypePricing
  let totalRooms = 0;
  let availableRooms = 0;
  let minPrice = Infinity;

  if (roomTypePricing && typeof roomTypePricing === 'object') {
    Object.values(roomTypePricing).forEach(room => {
      if (room.totalRooms) totalRooms += parseInt(room.totalRooms);
      if (room.availableRooms) availableRooms += parseInt(room.availableRooms);
      if (room.price) {
        const price = parseInt(room.price);
        if (price < minPrice) minPrice = price;
      }
    });
  }

  // Ensure primary image validation for new hostels
  let processedImages = images || [];
  if (processedImages.length > 0) {
    let primaryCount = processedImages.filter(img => img.isPrimary).length;
    if (primaryCount !== 1) {
      processedImages.forEach((img, index) => {
        img.isPrimary = index === 0;
      });
    }
  }

  // Process room type images
  let processedRoomTypePricing = roomTypePricing || {};
  Object.keys(processedRoomTypePricing).forEach(roomType => {
    if (processedRoomTypePricing[roomType].images) {
      let primaryCount = processedRoomTypePricing[roomType].images.filter(img => img.isPrimary).length;
      if (primaryCount !== 1 && processedRoomTypePricing[roomType].images.length > 0) {
        processedRoomTypePricing[roomType].images.forEach((img, index) => {
          img.isPrimary = index === 0;
        });
      }
    }
  });

  const hostel = new Hostel({
    owner: req.user._id,
    name,
    city,
    address,
    price: minPrice !== Infinity ? minPrice : 0, // Store minimum price for filtering
    advanceAmount: advanceAmount || 0,
    genderType,
    facilities,
    description,
    totalRooms,
    availableRooms,
    images: processedImages,
    rules,
    roomTypePricing: processedRoomTypePricing
  });

  const createdHostel = await hostel.save();
  const populatedHostel = await Hostel.findById(createdHostel._id)
    .populate('owner', 'name email phone');

  res.status(201).json(populatedHostel);
});

// @desc    Update a hostel
// @route   PUT /api/hostels/:id
// @access  Private/Owner
const updateHostel = asyncHandler(async (req, res) => {
  const {
    name,
    city,
    address,
    advanceAmount,
    genderType,
    facilities,
    description,
    images,
    rules,
    roomTypePricing,
    isActive
  } = req.body;

  const hostel = await Hostel.findById(req.params.id);

  if (hostel) {
    // Check if user owns this hostel or is admin
    if (hostel.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(401);
      throw new Error('Not authorized to update this hostel');
    }

    hostel.name = name || hostel.name;
    hostel.city = city || hostel.city;
    hostel.address = address || hostel.address;
    hostel.advanceAmount = advanceAmount !== undefined ? advanceAmount : hostel.advanceAmount;
    hostel.genderType = genderType || hostel.genderType;
    hostel.facilities = facilities || hostel.facilities;
    hostel.description = description || hostel.description;
    hostel.images = images || hostel.images;
    hostel.rules = rules || hostel.rules;
    hostel.isActive = isActive !== undefined ? isActive : hostel.isActive;

    // Update images with primary validation
    if (images) {
      // Ensure only one image is marked as primary
      let primaryCount = 0;
      images.forEach(img => {
        if (img.isPrimary) primaryCount++;
      });
      
      // If no primary or multiple primaries, set first image as primary
      if (primaryCount !== 1 && images.length > 0) {
        images.forEach((img, index) => {
          img.isPrimary = index === 0;
        });
      }
      
      hostel.images = images;
    }

    // Update roomTypePricing and recalculate totals
    if (roomTypePricing) {
      // Validate primary images for each room type
      Object.keys(roomTypePricing).forEach(roomType => {
        if (roomTypePricing[roomType].images) {
          let primaryCount = 0;
          roomTypePricing[roomType].images.forEach(img => {
            if (img.isPrimary) primaryCount++;
          });
          
          // If no primary or multiple primaries, set first image as primary
          if (primaryCount !== 1 && roomTypePricing[roomType].images.length > 0) {
            roomTypePricing[roomType].images.forEach((img, index) => {
              img.isPrimary = index === 0;
            });
          }
        }
      });
      
      hostel.roomTypePricing = roomTypePricing;
      
      // Recalculate total and available rooms from roomTypePricing
      let totalRooms = 0;
      let availableRooms = 0;
      let minPrice = Infinity;

      Object.values(roomTypePricing).forEach(room => {
        if (room.totalRooms) totalRooms += parseInt(room.totalRooms);
        if (room.availableRooms) availableRooms += parseInt(room.availableRooms);
        if (room.price) {
          const price = parseInt(room.price);
          if (price < minPrice) minPrice = price;
        }
      });

      hostel.totalRooms = totalRooms;
      hostel.availableRooms = availableRooms;
      hostel.price = minPrice !== Infinity ? minPrice : hostel.price;
    }

    const updatedHostel = await hostel.save();
    const populatedHostel = await Hostel.findById(updatedHostel._id)
      .populate('owner', 'name email phone');

    res.json(populatedHostel);
  } else {
    res.status(404);
    throw new Error('Hostel not found');
  }
});

// @desc    Delete a hostel
// @route   DELETE /api/hostels/:id
// @access  Private/Owner
const deleteHostel = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id);

  if (hostel) {
    // Check if user owns this hostel or is admin
    if (hostel.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(401);
      throw new Error('Not authorized to delete this hostel');
    }

    await Hostel.deleteOne({ _id: hostel._id });
    res.json({ message: 'Hostel removed' });
  } else {
    res.status(404);
    throw new Error('Hostel not found');
  }
});

// @desc    Get hostels by owner
// @route   GET /api/hostels/owner/my-hostels
// @access  Private/Owner
const getMyHostels = asyncHandler(async (req, res) => {
  const hostels = await Hostel.find({ owner: req.user._id })
    .populate('owner', 'name email phone')
    .sort({ createdAt: -1 });

  res.json(hostels);
});

// @desc    Get all cities
// @route   GET /api/hostels/cities
// @access  Public
const getCities = asyncHandler(async (req, res) => {
  const cities = await Hostel.distinct('city', { isActive: true });
  res.json(cities);
});

export {
  getHostels,
  getHostelById,
  createHostel,
  updateHostel,
  deleteHostel,
  getMyHostels,
  getCities
};