import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['student', 'owner', 'admin'],
    default: 'student'
  },
  phone: {
    type: String
  },
  address: {
    type: String
  },
  profileImage: {
    url: {
      type: String,
      default: ''
    },
    publicId: {
      type: String,
      default: ''
    }
  },
  bio: {
    type: String,
    default: ''
  },
  dateOfBirth: {
    type: Date
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', ''],
    default: ''
  },
  city: {
    type: String,
    default: ''
  },
  state: {
    type: String,
    default: ''
  },
  pincode: {
    type: String,
    default: ''
  },
  emergencyContact: {
    name: {
      type: String,
      default: ''
    },
    phone: {
      type: String,
      default: ''
    },
    relation: {
      type: String,
      default: ''
    }
  },
  // For students
  college: {
    type: String,
    default: ''
  },
  course: {
    type: String,
    default: ''
  },
  year: {
    type: String,
    default: ''
  },
  // For owners
  businessName: {
    type: String,
    default: ''
  },
  businessAddress: {
    type: String,
    default: ''
  },
  gstNumber: {
    type: String,
    default: ''
  },
  // Document Verification
  documents: {
    // For Students
    studentId: {
      url: String,
      publicId: String,
      uploadedAt: Date
    },
    bonafide: {
      url: String,
      publicId: String,
      uploadedAt: Date
    },
    govtId: {
      url: String,
      publicId: String,
      uploadedAt: Date
    },
    // For Owners
    propertyProof: {
      url: String,
      publicId: String,
      uploadedAt: Date
    }
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'submitted', 'approved', 'rejected'],
    default: 'pending'
  },
  verificationNotes: {
    type: String,
    default: ''
  },
  verifiedAt: {
    type: Date
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

const User = mongoose.model('User', userSchema);

export default User;