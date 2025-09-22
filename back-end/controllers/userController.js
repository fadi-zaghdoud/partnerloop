const User = require('../models/User');

// Get all users (for user list - accessible to all authenticated users)
exports.getAllUsers = async (req, res) => {
  try {
    const { status } = req.query;
    
    // Build filter
    const filter = { isActive: true };
    if (status) {
      filter.status = status;
    }

    const users = await User.find(filter)
      .populate('roles')
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch users'
    });
  }
};

// Get user by ID
exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('roles')
      .select('-password');

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        user
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch user'
    });
  }
};

// Update current user profile
exports.updateMe = async (req, res) => {
  try {
    // Don't allow password updates through this route
    if (req.body.password || req.body.passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'This route is not for password updates. Please use /updateMyPassword.'
      });
    }

    // Filter allowed fields
    const allowedFields = ['firstName', 'lastName', 'phone', 'avatar', 'aboutMe', 'skills', 'languages'];

    const filteredBody = {};
    Object.keys(req.body).forEach(el => {
      if (allowedFields.includes(el)) {
        filteredBody[el] = req.body[el];
      }
    });

    // Update user document
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      filteredBody,
      {
        new: true,
        runValidators: true
      }
    ).populate('roles');

    res.status(200).json({
      status: 'success',
      data: {
        user: updatedUser
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not update profile'
    });
  }
};

// Deactivate current user account
exports.deleteMe = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { isActive: false });

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not deactivate account'
    });
  }
};

// Admin: Update user
exports.updateUser = async (req, res) => {
  try {
    // Don't allow password updates through this route
    if (req.body.password) {
      return res.status(400).json({
        status: 'error',
        message: 'Password cannot be updated through this route'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('roles');

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        user
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not update user'
    });
  }
};

// Admin: Delete user
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not delete user'
    });
  }
};

// Admin: Get pending users
exports.getPendingUsers = async (req, res) => {
  try {
    const pendingUsers = await User.find({ 
      status: 'PENDING',
      userType: 'EXTERNAL',
      isActive: true 
    })
    .populate('roles')
    .select('-password')
    .sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      results: pendingUsers.length,
      data: {
        users: pendingUsers
      }
    });
  } catch (error) {
    console.error('Get pending users error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch pending users'
    });
  }
};

// Admin: Approve user
exports.approveUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    if (user.status !== 'PENDING') {
      return res.status(400).json({
        status: 'error',
        message: 'User is not in pending status'
      });
    }

    user.status = 'APPROVED';
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'User approved successfully',
      data: {
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          status: user.status
        }
      }
    });
  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not approve user'
    });
  }
};

// Admin: Reject user
exports.rejectUser = async (req, res) => {
  try {
    const { reason } = req.body; // Optional rejection reason
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    if (user.status !== 'PENDING') {
      return res.status(400).json({
        status: 'error',
        message: 'User is not in pending status'
      });
    }

    user.status = 'REJECTED';
    if (reason) {
      user.rejectionReason = reason;
    }
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'User rejected successfully',
      data: {
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          status: user.status,
          rejectionReason: reason
        }
      }
    });
  } catch (error) {
    console.error('Reject user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not reject user'
    });
  }
};

// Admin: Get all users (with admin status check)
exports.getAllUsersWithStatus = async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .populate('roles')
      .select('-password')
      .sort({ createdAt: -1 });

    // Also return current user info for debugging
    res.status(200).json({
      status: 'success',
      results: users.length,
      currentUser: {
        id: req.user._id,
        email: req.user.email,
        userType: req.user.userType,
        status: req.user.status
      },
      data: {
        users
      }
    });
  } catch (error) {
    console.error('Get all users with status error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch users'
    });
  }
};

// Get external users (for client selection)
exports.getExternalUsers = async (req, res) => {
  try {
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Only ADMIN users can view external users.'
      });
    }

    const { search } = req.query;

    const filter = {
      userType: 'EXTERNAL',
      status: 'APPROVED',
      isActive: true
    };

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(filter)
      .select('firstName lastName email avatar')
      .sort({ firstName: 1, lastName: 1 })
      .limit(50);

    res.status(200).json({
      status: 'success',
      results: users.length,
      data: { users }
    });
  } catch (error) {
    console.error('Get external users error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch external users'
    });
  }
};

// Get internal users (for member selection)
exports.getInternalUsers = async (req, res) => {
  try {
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Only ADMIN users can view internal users.'
      });
    }

    const { search } = req.query;

    const filter = {
      userType: 'INTERNAL',
      isActive: true
    };

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(filter)
      .select('firstName lastName email avatar')
      .sort({ firstName: 1, lastName: 1 })
      .limit(50);

    res.status(200).json({
      status: 'success',
      results: users.length,
      data: { users }
    });
  } catch (error) {
    console.error('Get internal users error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch internal users'
    });
  }
};

// Get users for email recipients (accessible to all authenticated users)
exports.getUsersForEmail = async (req, res) => {
  try {
    const users = await User.find({
      isActive: true,
      status: 'APPROVED'
    })
      .select('firstName lastName email profileImage userType')
      .sort({ firstName: 1, lastName: 1 });

    res.status(200).json({
      status: 'success',
      results: users.length,
      data: { users }
    });
  } catch (error) {
    console.error('Get users for email error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch users for email'
    });
  }
};

