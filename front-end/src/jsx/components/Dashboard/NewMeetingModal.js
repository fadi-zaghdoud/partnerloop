import React, { useState, useEffect } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';
import axiosInstance from '../../../services/AxiosInstance';
import swal from 'sweetalert';

const NewMeetingModal = ({ show, onHide, project, onMeetingCreated }) => {
  const [formData, setFormData] = useState({
    title: '',
    startTime: ''
  });
  const [creating, setCreating] = useState(false);
  const [selectedParticipants, setSelectedParticipants] = useState([]);

  // Initialize client as always selected
  useEffect(() => {
    if (show && project?.clientId) {
      setSelectedParticipants([project.clientId._id || project.clientId]);
    }
  }, [show, project]);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle participant selection (excluding client)
  const handleParticipantChange = (userId) => {
    // Don't allow client to be deselected
    if (project?.clientId && (userId === project.clientId._id || userId === project.clientId)) {
      return;
    }

    setSelectedParticipants(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  // Create meeting
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (!formData.title.trim()) {
      swal('Error', 'Please enter meeting title', 'error');
      return;
    }

    if (!formData.startTime) {
      swal('Error', 'Please select start time', 'error');
      return;
    }

    try {
      setCreating(true);

      const meetingData = {
        title: formData.title,
        startTime: new Date(formData.startTime).toISOString(),
        participants: selectedParticipants
      };

      const response = await axiosInstance.post(`/projects/${project._id}/meetings/create`, meetingData);

      // Create notifications for all participants
      console.log('🔔 Creating notifications for participants:', selectedParticipants);
      try {
        await Promise.all(selectedParticipants.map(async participantId => {
          console.log('📤 Sending notification to participant:', participantId);
          const notificationData = {
            recipient: participantId,
            title: 'Meeting Invitation',
            message: `You've been invited to meeting: ${formData.title}`,
            type: 'MEETING_INVITE',
            relatedEntityId: response.data._id,
            relatedEntityType: 'Meeting'
          };
          console.log('📋 Notification data:', notificationData);
          
          const notificationResponse = await axiosInstance.post('/notifications', notificationData);
          console.log('✅ Notification created successfully:', notificationResponse.data);
        }));
        console.log('🎉 All notifications created successfully');
      } catch (error) {
        console.error('❌ Error creating notifications:', error);
        console.error('Error details:', error.response?.data);
      }

      if (onMeetingCreated) {
        onMeetingCreated(response.data);
      }

      // Reset form
      setFormData({
        title: '',
        startTime: ''
      });
      setSelectedParticipants(project?.clientId ? [project.clientId._id || project.clientId] : []);

      onHide();
    } catch (error) {
      console.error('Error creating meeting:', error);
      let errorMessage = 'Failed to create meeting';

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      swal('Error', errorMessage, 'error');
    } finally {
      setCreating(false);
    }
  };

  // Reset form when modal closes
  const handleHide = () => {
    if (!creating) {
      setFormData({
        title: '',
        startTime: ''
      });
      setSelectedParticipants(project?.clientId ? [project.clientId._id || project.clientId] : []);
      onHide();
    }
  };

  // Get project members (excluding client)
  const getProjectMembers = () => {
    if (!project?.members) return [];

    return project.members.filter(member =>
      !project.clientId ||
      (member._id !== project.clientId._id && member._id !== project.clientId)
    );
  };

  return (
    <Modal show={show} onHide={handleHide} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Create New Meeting</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <div className="row">
            <div className="col-md-6">
              <Form.Group className="mb-3">
                <Form.Label className="text-black font-w500">Meeting Title *</Form.Label>
                <Form.Control
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter meeting title"
                  maxLength="100"
                  required
                />
              </Form.Group>
            </div>
            <div className="col-md-6">
              <Form.Group className="mb-3">
                <Form.Label className="text-black font-w500">Start Time *</Form.Label>
                <Form.Control
                  type="datetime-local"
                  name="startTime"
                  value={formData.startTime}
                  onChange={handleInputChange}
                  required
                />
              </Form.Group>
            </div>
          </div>

          {/* Client Field (Read-only) */}
          <Form.Group className="mb-3">
            <Form.Label className="text-black font-w500">Client</Form.Label>
            <Form.Control
              type="text"
              value={project?.clientId ?
                `${project.clientId.firstName || ''} ${project.clientId.lastName || ''}`.trim() ||
                project.client ||
                'Unknown Client' : 'No client assigned'}
              readOnly
              className="bg-light"
            />
            <Form.Text className="text-muted">
              Client is automatically included in the meeting
            </Form.Text>
          </Form.Group>

          {/* Participants Selection */}
          <Form.Group className="mb-3">
            <Form.Label className="text-black font-w500">Team Members</Form.Label>
            <div className="border rounded p-3" style={{ maxHeight: '200px', overflowY: 'auto' }}>
              {/* Client (always selected, cannot be removed) */}
              {project?.clientId && (
                <div className="mb-3">
                  <Form.Check
                    type="checkbox"
                    id="client-participant"
                    label={`${project.clientId.firstName || ''} ${project.clientId.lastName || ''}`.trim() || project.client || 'Client'}
                    checked={true}
                    disabled={true}
                    className="mb-2"
                  />
                  <small className="text-muted ms-3">Client (automatically included)</small>
                </div>
              )}

              {/* Project Members */}
              {getProjectMembers().length > 0 ? (
                getProjectMembers().map(member => (
                  <Form.Check
                    key={member._id}
                    type="checkbox"
                    id={`participant-${member._id}`}
                    label={`${member.firstName} ${member.lastName}`}
                    checked={selectedParticipants.includes(member._id)}
                    onChange={() => handleParticipantChange(member._id)}
                    className="mb-2"
                  />
                ))
              ) : (
                <p className="text-muted mb-0">No additional team members available</p>
              )}
            </div>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={handleHide}
            disabled={creating}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={creating}
          >
            {creating ? 'Creating...' : 'Create Meeting'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default NewMeetingModal;
