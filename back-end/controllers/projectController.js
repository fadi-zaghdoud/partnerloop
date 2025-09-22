const Project = require('../models/Projects');
const Comment = require('../models/Comment');

// Create a new project
const Notification = require('../models/Notification');

exports.createProject = async (req, res) => {
  try {
    console.log('=== PROJECT CREATION START ===');
    console.log('Request body:', req.body);
    console.log('User:', req.user);
    
    // Validate required fields
    const requiredFields = ['title', 'endDate', 'client', 'clientId'];
    const missingFields = requiredFields.filter(field => !req.body[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        details: [`Missing required fields: ${missingFields.join(', ')}`]
      });
    }
    
    // Validate endDate: must be after today
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Set to midnight for date-only comparison
    const endDate = new Date(req.body.endDate);
    if (isNaN(endDate.getTime()) || endDate <= today) {
      return res.status(400).json({
        error: 'Validation failed',
        details: ['End date must be a date after today.']
      });
    }
    // Create project data with automatic start date
    const projectData = {
      title: req.body.title,
      description: req.body.description || '',
      status: req.body.status || 'ACTIVE',
      startDate: new Date(), // Always set to current time
      endDate: endDate,
      client: req.body.client,
      clientId: req.body.clientId, // Store client ID for reference
      members: req.body.members || [],
      createdBy: req.user._id,
      projectAvatar: req.body.projectAvatar || null
    };

    // Validate clientId if provided
    if (req.body.clientId) {
      const User = require('../models/User');
      const clientExists = await User.findById(req.body.clientId);
      if (!clientExists) {
        return res.status(400).json({
          error: 'Validation failed',
          details: ['Invalid client ID provided']
        });
      }
    }
    
    console.log('Final project data:', projectData);
    console.log('Start date:', projectData.startDate);
    console.log('End date:', projectData.endDate);
    
    const project = new Project(projectData);
    console.log('Project model created, attempting to save...');
    
    const savedProject = await project.save();
    console.log('Project created successfully:', savedProject._id);
    console.log('=== PROJECT CREATION SUCCESS ===');

    // Create and deliver notifications for project members and client
    try {
      // Notification for client
      await Notification.createAndDeliver({
        type: 'PROJECT_ASSIGNED',
        title: 'New Project Assignment',
        message: `You have been assigned as the client for project "${savedProject.title}"`,
        recipient: savedProject.clientId,
        sender: req.user._id,
        relatedEntityId: savedProject._id,
        relatedEntityType: 'Project',
        actionUrl: `/project-details/${encodeURIComponent(savedProject.title)}`,
        priority: 'HIGH'
      });

      // Notifications for team members
      for (const memberId of savedProject.members) {
        await Notification.createAndDeliver({
          type: 'PROJECT_ASSIGNED',
          title: 'New Project Assignment',
          message: `You have been assigned to project "${savedProject.title}"`,
          recipient: memberId,
          sender: req.user._id,
          relatedEntityId: savedProject._id,
          relatedEntityType: 'Project',
          actionUrl: `/project-details/${encodeURIComponent(savedProject.title)}`,
          priority: 'HIGH'
        });
      }
    } catch (notifError) {
      console.error('Error creating project notifications:', notifError);
      // Continue with response as notifications are not critical
    }
    
    res.status(201).json(savedProject);
    
  } catch (error) {
    console.error('=== PROJECT CREATION ERROR ===');
    console.error('Error type:', error.constructor.name);
    
    // Create error notification for the project creator
    try {
      await Notification.create({
        type: 'PROJECT_ERROR',
        title: 'Project Creation Failed',
        message: `Failed to create project "${req.body.title}". Please try again.`,
        recipient: req.user._id,
        sender: req.user._id,
        relatedEntityType: 'Project',
        actionUrl: '/projects',
        isRead: false
      });
    } catch (notifError) {
      console.error('Error creating notification:', notifError);
    }
    
    // Send appropriate error response
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        error: 'Validation failed',
        details: Object.values(error.errors).map(err => err.message)
      });
    }
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    if (error.code === 11000 && error.keyPattern && error.keyPattern.title) {
      // Duplicate project name
      return res.status(400).json({
        error: 'Validation failed',
        details: ['A project with this name already exists. Please choose a different name.']
      });
    }
    if (error.name === 'ValidationError') {
      console.error('Validation errors:', error.errors);
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationErrors 
      });
    }
    
    res.status(400).json({ 
      error: error.message,
      details: error.errors ? Object.values(error.errors).map(err => err.message) : []
    });
  }
};

// Get all projects
exports.getProjects = async (req, res) => {
  try {
    let projects;
    
    // If user is admin, get all projects
    if (req.user.userType === 'ADMIN') {
      projects = await Project.find({}).populate('members', 'firstName lastName avatar').populate('clientId', 'firstName lastName avatar');
    } else {
      // Get projects where user is creator, member, or client
      projects = await Project.find({
        $or: [
          { createdBy: req.user._id },
          { members: req.user._id },
          { clientId: req.user._id }
        ]
      }).populate('members', 'firstName lastName avatar').populate('clientId', 'firstName lastName avatar');
    }
    
    res.status(200).json(projects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get a single project by ID
exports.getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('members', 'firstName lastName avatar')
      .populate('clientId', 'firstName lastName avatar');
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.status(200).json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get a single project by title
exports.getProjectByTitle = async (req, res) => {
  try {
    const decodedTitle = decodeURIComponent(req.params.title);
    const project = await Project.findOne({ title: decodedTitle })
      .populate('members', 'firstName lastName avatar')
      .populate('clientId', 'firstName lastName avatar');
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.status(200).json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update a project by ID
exports.updateProject = async (req, res) => {
  try {
    console.log('=== PROJECT UPDATE START ===');
    console.log('Request body:', req.body);
    console.log('Project ID:', req.params.id);
    console.log('User:', req.user);
    
    // Check if project exists
    const existingProject = await Project.findById(req.params.id);
    if (!existingProject) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Validate endDate if provided
    if (req.body.endDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Set to midnight for date-only comparison
      const endDate = new Date(req.body.endDate);
      if (isNaN(endDate.getTime()) || endDate <= today) {
        return res.status(400).json({
          error: 'Validation failed',
          details: ['End date must be a date after today.']
        });
      }
    }
    
    // Prepare update data
    const updateData = {
      title: req.body.title,
      description: req.body.description || '',
      status: req.body.status || 'ACTIVE',
      endDate: req.body.endDate ? new Date(req.body.endDate) : existingProject.endDate,
      client: req.body.client,
      clientId: req.body.clientId,
      members: req.body.members || [],
      projectAvatar: req.body.projectAvatar || null
    };
    
    console.log('Update data:', updateData);
    
    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { 
        new: true,
        runValidators: true 
      }
    ).populate('members', 'firstName lastName avatar').populate('clientId', 'firstName lastName avatar');
    
    console.log('Project updated successfully:', updatedProject._id);
    console.log('=== PROJECT UPDATE SUCCESS ===');
    
    res.status(200).json(updatedProject);
    
  } catch (error) {
    console.error('=== PROJECT UPDATE ERROR ===');
    console.error('Error type:', error.constructor.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    if (error.code === 11000 && error.keyPattern && error.keyPattern.title) {
      // Duplicate project name
      return res.status(400).json({
        error: 'Validation failed',
        details: ['A project with this name already exists. Please choose a different name.']
      });
    }
    if (error.name === 'ValidationError') {
      console.error('Validation errors:', error.errors);
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationErrors 
      });
    }
    
    res.status(400).json({ 
      error: error.message,
      details: error.errors ? Object.values(error.errors).map(err => err.message) : []
    });
  }
};

// Delete a project by ID
exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.status(200).json({ message: 'Project deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get project comments
exports.getProjectComments = async (req, res) => {
  try {
    const comments = await Comment.find({ project: req.params.id })
      .populate('author', 'firstName lastName avatar')
      .populate('replies.author', 'firstName lastName avatar')
      .populate('likes.user', 'firstName lastName avatar')
      .populate('replies.likes.user', 'firstName lastName avatar')
      .sort({ createdAt: -1 });
    
    res.status(200).json(comments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Add a comment to a project
exports.addProjectComment = async (req, res) => {
  try {
    // Check if project exists
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Validate comment content
    if (!req.body.content || req.body.content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content is required' });
    }

    if (req.body.content.length > 1000) {
      return res.status(400).json({ error: 'Comment cannot exceed 1000 characters' });
    }

    // Create the comment
    const comment = new Comment({
      project: req.params.id,
      author: req.user._id,
      content: req.body.content.trim()
    });

    const savedComment = await comment.save();
    
    // Populate author information for response
    await savedComment.populate('author', 'firstName lastName avatar');
    await savedComment.populate('likes.user', 'firstName lastName avatar');
    
    res.status(201).json(savedComment);
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle like on a comment
exports.toggleCommentLike = async (req, res) => {
  try {
    console.log('=== TOGGLE COMMENT LIKE START ===');
    console.log('Comment ID:', req.params.commentId);
    console.log('User ID:', req.user._id);
    
    const comment = await Comment.findById(req.params.commentId)
      .populate('author', 'firstName lastName avatar')
      .populate('replies.author', 'firstName lastName avatar')
      .populate('likes.user', 'firstName lastName avatar')
      .populate('replies.likes.user', 'firstName lastName avatar');
    
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    console.log('Comment found:', comment._id);
    console.log('Current likes:', JSON.stringify(comment.likes, null, 2));

    const userId = req.user._id;
    
    // Ensure likes array exists
    if (!comment.likes) {
      comment.likes = [];
    }
    
    // Check if user has already liked this comment
    const userLiked = comment.likes.some(like => {
      try {
        // Handle both populated user object and user ID
        const likeUserId = like.user ? (like.user._id || like.user).toString() : null;
        const currentUserId = userId.toString();
        return likeUserId === currentUserId;
      } catch (err) {
        console.error('Error checking like:', err);
        return false;
      }
    });

    console.log('User already liked:', userLiked);

    if (userLiked) {
      // Remove like - filter out the user's like
      comment.likes = comment.likes.filter(like => {
        try {
          const likeUserId = like.user ? (like.user._id || like.user).toString() : null;
          const currentUserId = userId.toString();
          return likeUserId !== currentUserId;
        } catch (err) {
          console.error('Error filtering like:', err);
          return true; // Keep the like if there's an error
        }
      });
      console.log('Removed like');
    } else {
      // Add like - only if user hasn't already liked
      comment.likes.push({ user: userId });
      console.log('Added like');
    }

    console.log('Likes after update:', JSON.stringify(comment.likes, null, 2));

    await comment.save();
    
    // Re-populate all fields after save to ensure everything is properly populated
    await comment.populate('author', 'firstName lastName avatar');
    await comment.populate('replies.author', 'firstName lastName avatar');
    await comment.populate('likes.user', 'firstName lastName avatar');
    await comment.populate('replies.likes.user', 'firstName lastName avatar');
    
    console.log('=== TOGGLE COMMENT LIKE SUCCESS ===');
    
    res.status(200).json({
      comment,
      liked: !userLiked,
      likesCount: comment.likes.length
    });
  } catch (error) {
    console.error('=== TOGGLE COMMENT LIKE ERROR ===');
    console.error('Error toggling comment like:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message });
  }
};

// Add reply to a comment
exports.addCommentReply = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId)
      .populate('author', 'firstName lastName avatar')
      .populate('replies.author', 'firstName lastName avatar')
      .populate('likes.user', 'firstName lastName avatar')
      .populate('replies.likes.user', 'firstName lastName avatar');
    
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    // Validate reply content
    if (!req.body.content || req.body.content.trim().length === 0) {
      return res.status(400).json({ error: 'Reply content is required' });
    }

    if (req.body.content.length > 500) {
      return res.status(400).json({ error: 'Reply cannot exceed 500 characters' });
    }

    // Add reply
    comment.replies.push({
      author: req.user._id,
      content: req.body.content.trim()
    });

    await comment.save();
    
    // Populate all information for response
    await comment.populate('author', 'firstName lastName avatar');
    await comment.populate('replies.author', 'firstName lastName avatar');
    await comment.populate('likes.user', 'firstName lastName avatar');
    await comment.populate('replies.likes.user', 'firstName lastName avatar');
    
    res.status(201).json(comment);
  } catch (error) {
    console.error('Error adding reply:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle like on a reply
exports.toggleReplyLike = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId)
      .populate('author', 'firstName lastName avatar')
      .populate('replies.author', 'firstName lastName avatar')
      .populate('likes.user', 'firstName lastName avatar')
      .populate('replies.likes.user', 'firstName lastName avatar');
    
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const replyIndex = parseInt(req.params.replyIndex);
    if (replyIndex < 0 || replyIndex >= comment.replies.length) {
      return res.status(404).json({ error: 'Reply not found' });
    }

    const reply = comment.replies[replyIndex];
    const userId = req.user._id;
    
    // Ensure likes array exists
    if (!reply.likes) {
      reply.likes = [];
    }
    
    const existingLikeIndex = reply.likes.findIndex(like => {
      try {
        // Handle both populated user object and user ID
        const likeUserId = like.user ? (like.user._id || like.user).toString() : null;
        const currentUserId = userId.toString();
        return likeUserId === currentUserId;
      } catch (err) {
        console.error('Error checking reply like:', err);
        return false;
      }
    });

    if (existingLikeIndex > -1) {
      // Unlike - remove the user's like
      reply.likes.splice(existingLikeIndex, 1);
      console.log('Removed reply like');
    } else {
      // Like - only if user hasn't already liked
      reply.likes.push({ user: userId });
      console.log('Added reply like');
    }

    await comment.save();
    
    // Re-populate after save to ensure all fields are properly populated
    await comment.populate('author', 'firstName lastName avatar');
    await comment.populate('replies.author', 'firstName lastName avatar');
    await comment.populate('likes.user', 'firstName lastName avatar');
    await comment.populate('replies.likes.user', 'firstName lastName avatar');
    
    res.status(200).json({
      comment,
      replyLiked: existingLikeIndex === -1,
      replyLikesCount: reply.likes.length
    });
  } catch (error) {
    console.error('Error toggling reply like:', error);
    res.status(500).json({ error: error.message });
  }
};
