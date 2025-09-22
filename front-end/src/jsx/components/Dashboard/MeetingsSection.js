import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert, Badge, Dropdown } from 'react-bootstrap';
import axiosInstance from '../../../services/AxiosInstance';
import swal from 'sweetalert';
import NewMeetingModal from './NewMeetingModal';
import JitsiMeetFrame from './JitsiMeetFrame';
import './MeetingsSection.css';

const MeetingsSection = ({ project, currentUser }) => {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewMeetingModal, setShowNewMeetingModal] = useState(false);
  const [filter, setFilter] = useState('all'); // all, upcoming, past
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest

  // Check if current user is admin
  const isAdmin = currentUser?.userType === 'ADMIN';

  // Fetch meetings for the project
  const fetchMeetings = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      
      if (filter === 'upcoming') {
        queryParams.append('upcoming', 'true');
      } else if (filter === 'past') {
        queryParams.append('past', 'true');
      }

      const response = await axiosInstance.get(`/projects/${project._id}/meetings?${queryParams}`);
      let fetchedMeetings = response.data.data?.meetings || response.data.data || [];

      // Ensure it's an array before sorting
      if (!Array.isArray(fetchedMeetings)) {
        console.warn('Meetings data is not an array:', fetchedMeetings);
        fetchedMeetings = [];
      }

      // Sort meetings
      fetchedMeetings.sort((a, b) => {
        const dateA = new Date(a.startTime);
        const dateB = new Date(b.startTime);
        return sortBy === 'newest' ? dateB - dateA : dateA - dateB;
      });

      setMeetings(fetchedMeetings);
    } catch (error) {
      console.error('Error fetching meetings:', error);
      swal('Error', 'Failed to load meetings', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load meetings when component mounts or filter changes
  useEffect(() => {
    if (project?._id) {
      fetchMeetings();
    }
  }, [project?._id, filter, sortBy]);

  // Handle meeting creation success
  const handleMeetingCreated = () => {
    setShowNewMeetingModal(false);
    fetchMeetings();
    swal('Success!', 'Meeting created successfully', 'success');
  };

  // Get meeting status badge
  const getMeetingStatusBadge = (meeting) => {
    const now = new Date();
    const startTime = new Date(meeting.startTime);
    const endTime = meeting.endTime ? new Date(meeting.endTime) : new Date(startTime.getTime() + (meeting.duration * 60000));

    if (meeting.status === 'CANCELLED') {
      return <Badge bg="danger">Cancelled</Badge>;
    }
    
    if (meeting.status === 'COMPLETED') {
      return <Badge bg="secondary">Completed</Badge>;
    }
    
    if (now < startTime) {
      return <Badge bg="primary">Upcoming</Badge>;
    } else if (now >= startTime && now <= endTime) {
      return <Badge bg="success">In Progress</Badge>;
    } else {
      return <Badge bg="secondary">Completed</Badge>;
    }
  };

  // Format date and time
  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    return {
      date: date.toLocaleDateString(undefined, { 
        weekday: 'short', 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }),
      time: date.toLocaleTimeString(undefined, { 
        hour: '2-digit', 
        minute: '2-digit' 
      })
    };
  };

  // Handle join meeting
  const handleJoinMeeting = (meeting) => {
    if (meeting && meeting.link && meeting.link.startsWith('http')) {
      window.open(meeting.link, '_blank', 'noopener,noreferrer');
    } else {
      alert(meeting.link || 'Meeting link not available');
    }
  };


  // Handle end meeting (admin)
  const handleEndMeeting = async (meetingId, status) => {
    try {
      const confirmMsg = status === 'COMPLETED'
        ? 'Are you sure you want to end this meeting?'
        : 'Are you sure you want to cancel this meeting?';
      const result = await swal({
        title: 'Confirm',
        text: confirmMsg,
        icon: status === 'COMPLETED' ? 'info' : 'warning',
        buttons: true,
        dangerMode: status === 'CANCELLED',
      });
      if (!result) return;
      await axiosInstance.patch(`/projects/meetings/${meetingId}`, { status });
      setMeetings(prevMeetings => prevMeetings.map(m =>
        m._id === meetingId ? { ...m, status } : m
      ));
      swal('Success!', `Meeting marked as ${status === 'COMPLETED' ? 'completed' : 'cancelled'}.`, 'success');
    } catch (error) {
      console.error('Error updating meeting status:', error);
      swal('Error', 'Failed to update meeting status', 'error');
    }
  };

  // Handle delete meeting
  const handleDeleteMeeting = async (meetingId) => {
    try {
      const result = await swal({
        title: "Are you sure?",
        text: "Once deleted, you will not be able to recover this meeting!",
        icon: "warning",
        buttons: true,
        dangerMode: true,
      });

      if (result) {
        await axiosInstance.delete(`/projects/meetings/${meetingId}`);
        setMeetings(prevMeetings => prevMeetings.filter(meeting => meeting._id !== meetingId));
        swal('Success!', 'Meeting deleted successfully', 'success');
      }
    } catch (error) {
      console.error('Error deleting meeting:', error);
      swal('Error', 'Failed to delete meeting', 'error');
    }
  };

  if (loading) {
    return (
      <div className="meetings-section">
        <div className="text-center py-4">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading meetings...</span>
          </div>
          <p className="mt-2">Loading meetings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="meetings-section">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="mb-1">Project Meetings</h4>
          <p className="text-muted mb-0">Manage and join project meetings</p>
        </div>
        {isAdmin && (
          <Button 
            variant="primary" 
            onClick={() => setShowNewMeetingModal(true)}
            className="btn-rounded"
          >
            <i className="fas fa-plus me-2"></i>
            New Meeting
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex gap-2">
          <Button
            variant={filter === 'all' ? 'primary' : 'outline-primary'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            All Meetings
          </Button>
          <Button
            variant={filter === 'upcoming' ? 'primary' : 'outline-primary'}
            size="sm"
            onClick={() => setFilter('upcoming')}
          >
            Upcoming
          </Button>
          <Button
            variant={filter === 'past' ? 'primary' : 'outline-primary'}
            size="sm"
            onClick={() => setFilter('past')}
          >
            Past
          </Button>
        </div>

        <Dropdown>
          <Dropdown.Toggle variant="outline-secondary" size="sm">
            Sort: {sortBy === 'newest' ? 'Newest First' : 'Oldest First'}
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Item onClick={() => setSortBy('newest')}>
              Newest First
            </Dropdown.Item>
            <Dropdown.Item onClick={() => setSortBy('oldest')}>
              Oldest First
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Meetings List */}
      {meetings.length === 0 ? (
        <div className="text-center py-5">
          <i className="fas fa-video fa-3x text-muted mb-3"></i>
          <h5 className="text-muted">No meetings found</h5>
          <p className="text-muted">
            {filter === 'upcoming' ? 'No upcoming meetings scheduled.' :
             filter === 'past' ? 'No past meetings found.' :
             'No meetings have been created for this project yet.'}
          </p>
          {isAdmin && filter === 'all' && (
            <Button 
              variant="primary" 
              onClick={() => setShowNewMeetingModal(true)}
              className="mt-2"
            >
              Create First Meeting
            </Button>
          )}
        </div>
      ) : (
        <div className="meetings-list">
          {meetings.map((meeting) => { /* eslint-disable-next-line react/jsx-key */
            const { date, time } = formatDateTime(meeting.startTime);
            const now = new Date();
const startTime = new Date(meeting.startTime);
const endTime = meeting.endTime ? new Date(meeting.endTime) : new Date(startTime.getTime() + (meeting.duration * 60000));
const isUpcoming = now < startTime;
const isInProgress = now >= startTime && now <= endTime && meeting.status !== 'CANCELLED';
const isCompleted = now > endTime || meeting.status === 'COMPLETED';
const isCancelled = meeting.status === 'CANCELLED';
const canJoin = isInProgress && !isCompleted && !isCancelled;
            
            return (
              <div key={meeting._id || meeting.meetingId || meeting.title + '-' + meeting.startTime} className="meeting-card card mb-3">
                <div className="card-body">
                  <div className="row align-items-center">
                    <div className="col-md-8">
                      <div className="d-flex align-items-start justify-content-between">
                        <div className="flex-grow-1">
                          <div className="d-flex align-items-center mb-2">
                            <h5 className="mb-0 me-3">{meeting.title}</h5>
                            {getMeetingStatusBadge(meeting)}
                          </div>
                          
                          <div className="meeting-details">
                            <div className="d-flex align-items-center mb-2">
                              <i className="fas fa-calendar-alt text-primary me-2"></i>
                              <span className="me-3">{date}</span>
                              <i className="fas fa-clock text-primary me-2"></i>
                              <span className="me-3">{time}</span>
                              <i className="fas fa-hourglass-half text-primary me-2"></i>
                              <span>{meeting.duration || 60} minutes</span>
                            </div>
                            
                            {meeting.description && (
                              <div className="d-flex align-items-start mb-2">
                                <i className="fas fa-info-circle text-primary me-2 mt-1"></i>
                                <span className="text-muted">{meeting.description}</span>
                              </div>
                            )}
                            
                            <div className="d-flex align-items-center">
                              <i className="fas fa-users text-primary me-2"></i>
                              <div className="participants-avatars">
                                {meeting.participants?.slice(0, 4).map((participant, index) => (
                                  <img
                                    key={`${meeting._id}-participant-${participant._id || index}`}
                                    src={participant.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
                                    alt={`${participant.firstName} ${participant.lastName}`}
                                    className="participant-avatar"
                                    title={`${participant.firstName} ${participant.lastName}`}
                                    onError={(e) => {
                                      e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                                      e.target.onerror = null;
                                    }}
                                  />
                                ))}
                                {meeting.participants?.length > 4 && (
                                  <span className="participant-count">
                                    +{meeting.participants.length - 4}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="col-md-4 text-end">
                      <div className="meeting-actions">
                        {!isCompleted && !isCancelled && (
  <>
    <Button
      variant={canJoin ? "success" : "primary"}
      size="sm"
      onClick={() => handleJoinMeeting(meeting)}
      className="me-2 mb-2"
      disabled={!canJoin || !meeting.link}
    >
      <i className="fas fa-video me-1"></i>
      {meeting.link ? (canJoin ? 'Join Now' : 'Join Meeting') : 'Link Not Available'}
    </Button>
    {isAdmin && (
      <>
        {(now >= startTime && now <= endTime && meeting.status !== 'CANCELLED' && meeting.status !== 'COMPLETED') && (
          <Button
            variant="outline-success"
            size="sm"
            className="me-2 mb-2"
            onClick={() => handleEndMeeting(meeting._id, 'COMPLETED')}
          >
            <i className="fas fa-check-circle me-1"></i> End
          </Button>
        )}
        {(now < startTime && meeting.status !== 'CANCELLED' && meeting.status !== 'COMPLETED') && (
          <Button
            variant="outline-danger"
            size="sm"
            className="me-2 mb-2"
            onClick={() => handleEndMeeting(meeting._id, 'CANCELLED')}
          >
            <i className="fas fa-ban me-1"></i> Cancel
          </Button>
        )}
      </>
    )}
  </>
)}
                        
                        {meeting.passcode && (
                          <div className="meeting-passcode mb-2">
                            <small className="text-muted">
                              <i className="fas fa-key me-1"></i>
                              Passcode: <strong>{meeting.passcode}</strong>
                            </small>
                          </div>
                        )}
                        
                        {isAdmin && (
  <Dropdown className="d-inline-block">
    <Dropdown.Toggle variant="outline-secondary" size="sm">
      <i className="fas fa-ellipsis-v"></i>
    </Dropdown.Toggle>
    <Dropdown.Menu>
      <Dropdown.Item onClick={() => handleDeleteMeeting(meeting._id)}>
        <i className="fas fa-trash me-2 text-danger"></i>
        Delete Meeting
      </Dropdown.Item>
    </Dropdown.Menu>
  </Dropdown>
)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      
      {/* New Meeting Modal */}
      {showNewMeetingModal && (
        <NewMeetingModal
          show={showNewMeetingModal}
          onHide={() => setShowNewMeetingModal(false)}
          project={project}
          onMeetingCreated={handleMeetingCreated}
        />
      )}
    </div>
  );
};

export default MeetingsSection;
