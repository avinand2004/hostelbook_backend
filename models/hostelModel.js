import mongoose from 'mongoose';

const hostelSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true
  },
  address: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  advanceAmount: {
    type: Number,
    required: true,
    default: 0
  },
  genderType: {
    type: String,
    enum: ['male', 'female', 'co-ed'],
    required: true
  },
  facilities: [{
    type: String
  }],
  description: {
    type: String,
    required: true
  },
  totalRooms: {
    type: Number,
    required: true
  },
  availableRooms: {
    type: Number,
    required: true
  },
  roomType: {
    type: String
  },
  roomTypePricing: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  images: [{
    url: String,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  rules: [{
    type: String
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

const Hostel = mongoose.model('Hostel', hostelSchema);

export default Hostel;