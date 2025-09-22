const Meeting = require('../models/Meeting');
const Project = require('../models/Projects');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendEmail } = require('./emailController');

// Get meetings for a user (where user is a participant)
const getUserMeetings = async (req, res) => {
  try {
    const { participantId } = req.query;
    const userId = participantId || req.user?.id;

    if (!userId) {
      return res.status(400).json({
        status: 'error',
        message: 'User ID is required'
      });
    }

    // Find meetings where user is a participant
    const meetings = await Meeting.find({
      participants: userId,
      status: { $ne: 'CANCELLED' } // Exclude cancelled meetings
    })
    .populate('participants', 'name email avatar')
    .populate('createdBy', 'name email avatar')
    .populate('projectId', 'title')
    .sort({ startTime: 1 });

    res.status(200).json({
      status: 'success',
      results: meetings.length,
      data: {
        meetings
      }
    });
  } catch (error) {
    console.error('Get user meetings error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve meetings'
    });
  }
};

// Create a new meeting
const createMeeting = async (req, res) => {
  try {
    const { id: projectId } = req.params; // Get project ID from URL params
    const { title, startTime, participants, description } = req.body;
    const createdBy = req.user?.id;

    if (!createdBy) {
      return res.status(401).json({
        status: 'error',
        message: 'User not authenticated'
      });
    }

    // Validate required fields
    if (!title || !startTime) {
      return res.status(400).json({
        status: 'error',
        message: 'Title and start time are required'
      });
    }

    // Generate a meeting link (you can customize this based on your needs)
    const meetingLink = `https://meet.jit.si/partnerloop-${projectId}-${Date.now()}`;

    // Create meeting
    const meeting = new Meeting({
      title,
      startTime: new Date(startTime),
      participants: participants || [createdBy],
      projectId,
      createdBy,
      link: meetingLink,
      description,
      duration: 60, // Default 1 hour
      status: 'SCHEDULED'
    });

    await meeting.save();

    await meeting.populate([
      { path: 'participants', select: 'name email avatar' },
      { path: 'createdBy', select: 'name email avatar' },
      { path: 'projectId', select: 'title' }
    ]);

    // Create database notifications for participants
    try {
      // Create notifications for all participants except the creator
      const notificationPromises = meeting.participants
        .filter(participantId => participantId.toString() !== meeting.createdBy.toString())
        .map(async (participantId) => {
          // Get project title for navigation URL
          const project = await Project.findById(meeting.projectId);
          const encodedTitle = encodeURIComponent(project.title);
          
          await Notification.createAndDeliver({
            recipient: participantId,
            title: 'Meeting Invitation',
            message: `You've been invited to meeting: ${meeting.title}`,
            type: 'MEETING_INVITE',
            relatedEntityId: meeting._id,
            relatedEntityType: 'Meeting',
            sender: meeting.createdBy,
            actionUrl: `/project-details/${encodedTitle}?section=meetings`,
            priority: 'HIGH'
          });
          
          console.log(`📅 Meeting notification sent to participant: ${participantId}`);
        });
      
      await Promise.all(notificationPromises);
      console.log('✅ All meeting notifications created and delivered successfully');
    } catch (notificationError) {
      console.error('Error creating meeting notifications:', notificationError);
      // Don't fail the meeting creation if notifications fail
    }

    res.status(201).json({
      status: 'success',
      data: {
        meeting
      }
    });

  } catch (error) {
    console.error('Create meeting error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create meeting'
    });
  }
};

// Get single meeting by ID
const getMeeting = async (req, res) => {
  try {
    const { id } = req.params;
    
    const meeting = await Meeting.findById(id)
      .populate('participants', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'title');

    if (!meeting) {
      return res.status(404).json({
        status: 'error',
        message: 'Meeting not found'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        meeting
      }
    });
  } catch (error) {
    console.error('Get meeting error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve meeting'
    });
  }
};

// Update meeting
const updateMeeting = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const userId = req.user?.id;

    const meeting = await Meeting.findById(id);
    if (!meeting) {
      return res.status(404).json({
        status: 'error',
        message: 'Meeting not found'
      });
    }

    // Check if user can update the meeting (creator or admin)
    const isAdmin = req.user?.userType === 'ADMIN';
    const isCreator = meeting.createdBy.toString() === userId;

    if (!isAdmin && !isCreator) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Only meeting creator or admin can update meetings'
      });
    }

    // Update meeting
    Object.assign(meeting, updates);
    await meeting.save();

    await meeting.populate([
      { path: 'participants', select: 'name email avatar' },
      { path: 'createdBy', select: 'name email avatar' },
      { path: 'projectId', select: 'title' }
    ]);

    // Create database notifications for participants
    try {
      // Create notifications for all participants except the creator
      const notificationPromises = meeting.participants
        .filter(participantId => participantId.toString() !== meeting.createdBy.toString())
        .map(async (participantId) => {
          // Get project title for navigation URL
          const project = await Project.findById(meeting.projectId);
          const encodedTitle = encodeURIComponent(project.title);
          
          await Notification.createAndDeliver({
            recipient: participantId,
            title: 'Meeting Updated',
            message: `Meeting "${meeting.title}" has been updated`,
            type: 'MEETING_INVITE',
            relatedEntityId: meeting._id,
            relatedEntityType: 'Meeting',
            sender: meeting.createdBy,
            actionUrl: `/project-details/${encodedTitle}?section=meetings`,
            priority: 'HIGH'
          });
          
          console.log(`📅 Meeting notification sent to participant: ${participantId}`);
        });
      
      await Promise.all(notificationPromises);
      console.log('✅ All meeting notifications created and delivered successfully');
    } catch (notificationError) {
      console.error('Error creating meeting notifications:', notificationError);
      // Don't fail the meeting creation if notifications fail
    }

    // TODO: Send email notifications to participants
    // The sendMeetingNotifications function needs to be implemented
    // try {
    //   await sendMeetingNotifications(meeting, 'updated');
    // } catch (emailError) {
    //   console.error('Error sending meeting notifications:', emailError);
    //   // Don't fail the meeting update if email fails
    // }

    res.status(200).json({
      status: 'success',
      data: {
        meeting
      }
    });

  } catch (error) {
    console.error('Update meeting error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update meeting'
    });
  }
};

// Delete meeting
const deleteMeeting = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const meeting = await Meeting.findById(id);
    if (!meeting) {
      return res.status(404).json({
        status: 'error',
        message: 'Meeting not found'
      });
    }

    // Check if user can delete the meeting (creator or admin)
    const isAdmin = req.user?.userType === 'ADMIN';
    const isCreator = meeting.createdBy.toString() === userId;

    if (!isAdmin && !isCreator) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Only meeting creator or admin can delete meetings'
      });
    }

    await Meeting.findByIdAndDelete(id);

    res.status(200).json({
      status: 'success',
      message: 'Meeting deleted successfully'
    });

  } catch (error) {
    console.error('Delete meeting error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete meeting'
    });
  }
};

// Get meetings for a project
const getProjectMeetings = async (req, res) => {
  try {
    const { id: projectId } = req.params;
    const { status, upcoming, past, limit = 50, page = 1 } = req.query;

    // Verify project exists and user has access
    const project = await Project.findById(projectId).populate('members');
    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found'
      });
    }

    // Check if user has access to project
    const userId = req.user?.id;
    const isAdmin = req.user?.userType === 'ADMIN';

    if (!userId) {
      return res.status(401).json({
        status: 'error',
        message: 'User not authenticated'
      });
    }

    const isProjectMember = project.members.some(member => member._id.toString() === userId);
    const isProjectCreator = project.createdBy.toString() === userId;
    const isClient = project.clientId && project.clientId.toString() === userId;

    if (!isAdmin && !isProjectMember && !isProjectCreator && !isClient) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. You must be a project member to view meetings'
      });
    }

    // Build query
    const query = { projectId };

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Filter by time
    const now = new Date();
    if (upcoming === 'true') {
      query.startTime = { $gte: now };
    } else if (past === 'true') {
      query.startTime = { $lt: now };
    }

    // Get meetings with pagination
    const meetings = await Meeting.find(query)
      .populate('participants', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .sort({ startTime: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Get total count
    const total = await Meeting.countDocuments(query);

    res.status(200).json({
      status: 'success',
      data: {
        meetings
      },
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get project meetings error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve meetings'
    });
  }
};

// Get single meeting by ID (for project routes)
const getMeetingById = async (req, res) => {
  try {
    const { meetingId } = req.params;

    const meeting = await Meeting.findById(meetingId)
      .populate('participants', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('projectId', 'title');

    if (!meeting) {
      return res.status(404).json({
        status: 'error',
        message: 'Meeting not found'
      });
    }

    // Check if user has access to the meeting
    const userId = req.user?.id;
    const isAdmin = req.user?.userType === 'ADMIN';
    const isParticipant = meeting.participants.some(participant => participant._id.toString() === userId);
    const isCreator = meeting.createdBy._id.toString() === userId;

    if (!isAdmin && !isParticipant && !isCreator) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. You must be a meeting participant to view this meeting'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        meeting
      }
    });

  } catch (error) {
    console.error('Get meeting by ID error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve meeting'
    });
  }
};

module.exports = {
  getUserMeetings,
  createMeeting,
  getMeeting,
  updateMeeting,
  deleteMeeting,
  getProjectMeetings,
  getMeetingById
};
