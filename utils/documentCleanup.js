import Booking from '../models/bookingModel.js';
import User from '../models/userModel.js';

// Function to delete user documents after checkout
export const deleteExpiredUserDocuments = async () => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find all bookings where checkout date has passed
    const expiredBookings = await Booking.find({
      checkOut: { $lt: today },
      status: 'confirmed'
    }).populate('student');

    console.log(`Found ${expiredBookings.length} expired bookings`);

    for (const booking of expiredBookings) {
      if (booking.student && booking.student.documents) {
        const user = await User.findById(booking.student._id);
        
        if (user && user.documents) {
          // Clear documents
          user.documents = {};
          user.verificationStatus = 'pending';
          user.verificationNotes = 'Documents cleared after checkout';
          
          await user.save();
          console.log(`Cleared documents for user: ${user.name} (${user.email})`);
        }
      }
    }

    return {
      success: true,
      message: `Processed ${expiredBookings.length} expired bookings`
    };
  } catch (error) {
    console.error('Error in document cleanup:', error);
    return {
      success: false,
      error: error.message
    };
  }
};
