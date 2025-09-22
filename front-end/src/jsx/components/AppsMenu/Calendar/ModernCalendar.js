import React, { Component } from "react";
import { Col, Row, Card, Modal, Button, Badge } from "react-bootstrap";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import PageTitle from "../../../layouts/PageTitle";
import CalendarService from "../../../../services/CalendarService";
import { connect } from 'react-redux';

class ModernCalendar extends Component {
   constructor(props) {
      super(props);
      this.state = {
         calendarEvents: [],
         loading: true,
         error: null,
         showModal: false,
         selectedEvent: null
      };
   }

   async componentDidMount() {
      try {
         await this.loadUserTasksAndMeetings();
      } catch (error) {
         console.error('Error loading calendar data:', error);
         this.setState({ error: 'Failed to load calendar data', loading: false });
      }
   }

   loadUserTasksAndMeetings = async () => {
      try {
         this.setState({ loading: true });
         
         const userId = this.props.user?.id;
         if (!userId) {
            this.setState({ 
               error: 'Please log in to view your calendar', 
               loading: false 
            });
            return;
         }
         
         // Use the CalendarService to get all events
         const calendarEvents = await CalendarService.getMyCalendarEvents(userId);
         
         this.setState({ 
            calendarEvents, 
            loading: false 
         });
      } catch (error) {
         console.error('Error loading calendar data:', error);
         this.setState({ error: 'Failed to load calendar data', loading: false });
      }
   }

   handleDateClick = (arg) => {
      console.log('Date clicked:', arg.dateStr);
      // You can add event creation logic here
   }

   handleEventClick = (clickInfo) => {
      const event = clickInfo.event;
      const eventType = event.extendedProps.type;
      const eventData = event.extendedProps.data;
      
      // Open modal with event details
      this.setState({
         showModal: true,
         selectedEvent: {
            type: eventType,
            data: eventData,
            title: event.title,
            start: event.start,
            end: event.end,
            backgroundColor: event.backgroundColor,
            projectTitle: event.extendedProps.projectTitle
         }
      });
   }

   handleCloseModal = () => {
      this.setState({
         showModal: false,
         selectedEvent: null
      });
   }

   handleNavigateToEvent = () => {
      const { selectedEvent } = this.state;
      if (!selectedEvent) return;

      if (selectedEvent.type === 'task') {
         // Navigate to task in kanban board
         const taskData = selectedEvent.data;
         const projectId = taskData.projectId || taskData.project?._id || taskData.project;
         
         if (projectId) {
            window.location.href = `/kanban/${projectId}`;
         } else {
            console.log('Task data:', taskData);
            alert('Project information not available for this task');
         }
      } else if (selectedEvent.type === 'meeting') {
         // Navigate to meeting details or show meeting link
         const meetingData = selectedEvent.data;
         if (meetingData.link) {
            window.open(meetingData.link, '_blank');
         } else {
            alert('Meeting link not available');
         }
      }
   }

   render() {
      const { calendarEvents, loading, error } = this.state;
      const { user } = this.props;

      if (loading) {
         return (
            <div className="h-80">
               <PageTitle activeMenu="Personal Calendar" motherMenu="Apps" />
               <Row>
                  <Col lg={12}>
                     <Card>
                        <Card.Header>
                           <Card.Title>📅 Loading Calendar...</Card.Title>
                        </Card.Header>
                        <Card.Body>
                           <div className="d-flex justify-content-center p-4">
                              <div className="spinner-border text-primary" role="status">
                                 <span className="sr-only">Loading...</span>
                              </div>
                           </div>
                        </Card.Body>
                     </Card>
                  </Col>
               </Row>
            </div>
         );
      }

      if (error) {
         return (
            <div className="h-80">
               <PageTitle activeMenu="Personal Calendar" motherMenu="Apps" />
               <Row>
                  <Col lg={12}>
                     <Card>
                        <Card.Header>
                           <Card.Title>📅 Calendar Error</Card.Title>
                        </Card.Header>
                        <Card.Body>
                           <div className="alert alert-danger">{error}</div>
                        </Card.Body>
                     </Card>
                  </Col>
               </Row>
            </div>
         );
      }

      const taskCount = calendarEvents.filter(e => e.extendedProps?.type === 'task').length;
      const meetingCount = calendarEvents.filter(e => e.extendedProps?.type === 'meeting').length;

      return (
         <div className="h-80">
            <PageTitle activeMenu="Personal Calendar" motherMenu="Apps" />
            
            <Row>
               <Col lg={12}>
                  <Card>
                     <Card.Header>
                        <Card.Title>
                           📅 {user?.name ? `${user.name}'s` : 'My'} Personal Calendar
                        </Card.Title>
                        <small className="text-muted">
                           📋 {taskCount} Tasks • 🤝 {meetingCount} Meetings
                        </small>
                     </Card.Header>
                     <Card.Body>
                        <FullCalendar
                           plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                           headerToolbar={{
                              left: 'prev,next today',
                              center: 'title',
                              right: 'dayGridMonth,timeGridWeek,timeGridDay'
                           }}
                           initialView="dayGridMonth"
                           editable={false}
                           selectable={true}
                           selectMirror={true}
                           dayMaxEvents={true}
                           events={calendarEvents}
                           dateClick={this.handleDateClick}
                           eventClick={this.handleEventClick}
                           height="auto"
                           eventDisplay="block"
                           eventTimeFormat={{
                              hour: 'numeric',
                              minute: '2-digit',
                              meridiem: 'short'
                           }}
                        />
                     </Card.Body>
                  </Card>
               </Col>
            </Row>

            {/* Event Details Modal */}
            <Modal show={this.state.showModal} onHide={this.handleCloseModal} size="lg">
               <Modal.Header closeButton>
                  <Modal.Title>
                     {this.state.selectedEvent?.type === 'task' ? '📋' : '🤝'} Event Details
                  </Modal.Title>
               </Modal.Header>
               <Modal.Body>
                  {this.state.selectedEvent && (
                     <div>
                        <div className="mb-3">
                           <h5 className="mb-2">
                              <Badge 
                                 bg={this.state.selectedEvent.type === 'task' ? 'primary' : 'success'}
                                 className="me-2"
                              >
                                 {this.state.selectedEvent.type === 'task' ? 'Task' : 'Meeting'}
                              </Badge>
                              {this.state.selectedEvent.title}
                           </h5>
                        </div>

                        <div className="row">
                           <div className="col-md-6">
                              <strong>📅 Start Date:</strong>
                              <p>{this.state.selectedEvent.start ? new Date(this.state.selectedEvent.start).toLocaleString() : 'Not specified'}</p>
                           </div>
                           {this.state.selectedEvent.end && (
                              <div className="col-md-6">
                                 <strong>⏰ End Date:</strong>
                                 <p>{new Date(this.state.selectedEvent.end).toLocaleString()}</p>
                              </div>
                           )}
                        </div>

                        {this.state.selectedEvent.type === 'task' && this.state.selectedEvent.data && (
                           <div className="mt-3">
                              <h6>Task Details:</h6>
                              {this.state.selectedEvent.data.description && (
                                 <p><strong>Description:</strong> {this.state.selectedEvent.data.description}</p>
                              )}
                              {this.state.selectedEvent.data.priority && (
                                 <p><strong>Priority:</strong> 
                                    <Badge bg={
                                       this.state.selectedEvent.data.priority === 'high' ? 'danger' :
                                       this.state.selectedEvent.data.priority === 'medium' ? 'warning' : 'secondary'
                                    } className="ms-2">
                                       {this.state.selectedEvent.data.priority}
                                    </Badge>
                                 </p>
                              )}
                              {(this.state.selectedEvent.data.assignee || (this.state.selectedEvent.data.assignees && this.state.selectedEvent.data.assignees.length > 0)) && (
                                 <div>
                                    <strong>Assigned to:</strong>
                                    
                                    {/* Single assignee (backward compatibility) */}
                                    {this.state.selectedEvent.data.assignee && (
                                       <div className="d-flex align-items-center mt-2 p-2 border rounded">
                                          <div className="me-3">
                                             <img 
                                                src={
                                                   typeof this.state.selectedEvent.data.assignee === 'object' 
                                                      ? this.state.selectedEvent.data.assignee.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'
                                                      : 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'
                                                }
                                                alt="Assignee"
                                                className="rounded-circle"
                                                style={{
                                                   width: '35px',
                                                   height: '35px',
                                                   objectFit: 'cover'
                                                }}
                                                onError={(e) => {
                                                   e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                                                }}
                                             />
                                          </div>
                                          
                                          <div className="flex-grow-1">
                                             <div className="fw-bold">
                                                {(() => {
                                                   const assignee = this.state.selectedEvent.data.assignee;
                                                   
                                                   if (typeof assignee === 'object') {
                                                      const fullName = assignee.fullName;
                                                      if (fullName && fullName !== 'undefined undefined' && !fullName.includes('undefined')) {
                                                         return fullName;
                                                      }
                                                      
                                                      if (assignee.firstName && assignee.lastName) {
                                                         return `${assignee.firstName} ${assignee.lastName}`;
                                                      }
                                                      
                                                      return assignee.email || 'Unknown User';
                                                   }
                                                   return assignee;
                                                })()}
                                             </div>
                                             {typeof this.state.selectedEvent.data.assignee === 'object' && 
                                              this.state.selectedEvent.data.assignee.email && (
                                                <small className="text-muted">{this.state.selectedEvent.data.assignee.email}</small>
                                             )}
                                          </div>
                                          
                                          <Badge bg="info" className="ms-2">Primary</Badge>
                                       </div>
                                    )}
                                    
                                    {/* Multiple assignees */}
                                    {this.state.selectedEvent.data.assignees && this.state.selectedEvent.data.assignees.length > 0 && (
                                       <div className="mt-2">
                                          {this.state.selectedEvent.data.assignee && (
                                             <p className="mb-2"><strong>Additional Assignees:</strong></p>
                                          )}
                                          {!this.state.selectedEvent.data.assignee && (
                                             <p className="mb-2"><strong>Assignees ({this.state.selectedEvent.data.assignees.length}):</strong></p>
                                          )}
                                          
                                          {this.state.selectedEvent.data.assignees.map((assignee, index) => (
                                             <div key={index} className="d-flex align-items-center mb-2 p-2 border rounded">
                                                <div className="me-3">
                                                   <img 
                                                      src={assignee.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
                                                      alt={assignee.name || 'User'}
                                                      className="rounded-circle"
                                                      style={{
                                                         width: '35px',
                                                         height: '35px',
                                                         objectFit: 'cover'
                                                      }}
                                                      onError={(e) => {
                                                         e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                                                      }}
                                                   />
                                                </div>
                                                
                                                <div className="flex-grow-1">
                                                   <div className="fw-bold">
                                                      {typeof assignee === 'object' ? (assignee.name || assignee.email || 'Unknown User') : assignee}
                                                   </div>
                                                   {assignee.email && assignee.name && (
                                                      <small className="text-muted">{assignee.email}</small>
                                                   )}
                                                </div>
                                             </div>
                                          ))}
                                       </div>
                                    )}
                                 </div>
                              )}
                              {(this.state.selectedEvent.projectTitle || this.state.selectedEvent.data.project) && (
                                 <p><strong>Project:</strong> {
                                    (() => {
                                       // If projectTitle is available and not "Unknown Project", use it
                                       if (this.state.selectedEvent.projectTitle && this.state.selectedEvent.projectTitle !== 'Unknown Project') {
                                          return this.state.selectedEvent.projectTitle;
                                       }
                                       
                                       // If project is an object, try to get title
                                       if (typeof this.state.selectedEvent.data.project === 'object') {
                                          return this.state.selectedEvent.data.project.title || 
                                                 this.state.selectedEvent.data.project.name || 
                                                 'Project Details Available';
                                       }
                                       
                                       // If project is just an ID string, show a better message
                                       if (typeof this.state.selectedEvent.data.project === 'string') {
                                          return `Project ID: ${this.state.selectedEvent.data.project.substring(0, 8)}...`;
                                       }
                                       
                                       return 'Unknown Project';
                                    })()
                                 }</p>
                              )}
                           </div>
                        )}

                        {this.state.selectedEvent.type === 'meeting' && this.state.selectedEvent.data && (
                           <div className="mt-3">
                              <h6>Meeting Details:</h6>
                              {this.state.selectedEvent.data.description && (
                                 <p><strong>Description:</strong> {this.state.selectedEvent.data.description}</p>
                              )}
                              
                              {/* Project Information */}
                              {(this.state.selectedEvent.projectTitle || this.state.selectedEvent.data.projectId) && (
                                 <p><strong>Project:</strong> {
                                    (() => {
                                       // Try projectTitle from extendedProps first
                                       if (this.state.selectedEvent.projectTitle && this.state.selectedEvent.projectTitle !== 'Unknown Project') {
                                          return this.state.selectedEvent.projectTitle;
                                       }
                                       
                                       // Try projectId.title from data
                                       if (this.state.selectedEvent.data.projectId?.title) {
                                          return this.state.selectedEvent.data.projectId.title;
                                       }
                                       
                                       return 'Unknown Project';
                                    })()
                                 }</p>
                              )}
                              
                              {/* Participants Information */}
                              {this.state.selectedEvent.data.participants && (
                                 <div>
                                    <p><strong>Participants ({this.state.selectedEvent.data.participants.length}):</strong></p>
                                    <div className="ms-3">
                                       {this.state.selectedEvent.data.participants.map((participant, index) => (
                                          <div key={index} className="d-flex align-items-center mb-2 p-2 border rounded">
                                             {/* Profile Picture */}
                                             <div className="me-3">
                                                <img 
                                                   src={participant.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
                                                   alt={participant.name || 'User'}
                                                   className="rounded-circle"
                                                   style={{
                                                      width: '40px',
                                                      height: '40px',
                                                      objectFit: 'cover'
                                                   }}
                                                   onError={(e) => {
                                                      e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                                                   }}
                                                />
                                             </div>
                                             
                                             {/* Participant Info */}
                                             <div className="flex-grow-1">
                                                <div className="fw-bold">
                                                   {(() => {
                                                      // Handle different participant data formats
                                                      if (typeof participant === 'object') {
                                                         return participant.name || participant.email || 'Unknown User';
                                                      }
                                                      return participant;
                                                   })()}
                                                </div>
                                                {participant.email && participant.name && (
                                                   <small className="text-muted">{participant.email}</small>
                                                )}
                                             </div>
                                             
                                             {/* Role Badge (if it's the creator) */}
                                             {this.state.selectedEvent.data.createdBy && 
                                              participant._id === this.state.selectedEvent.data.createdBy._id && (
                                                <Badge bg="warning" text="dark" className="ms-2">
                                                   Organizer
                                                </Badge>
                                             )}
                                          </div>
                                       ))}
                                    </div>
                                 </div>
                              )}
                              
                              {/* Meeting Status */}
                              {this.state.selectedEvent.data.status && (
                                 <p><strong>Status:</strong> 
                                    <Badge bg={
                                       this.state.selectedEvent.data.status === 'SCHEDULED' ? 'primary' :
                                       this.state.selectedEvent.data.status === 'IN_PROGRESS' ? 'warning' :
                                       this.state.selectedEvent.data.status === 'COMPLETED' ? 'success' : 'secondary'
                                    } className="ms-2">
                                       {this.state.selectedEvent.data.status.replace('_', ' ')}
                                    </Badge>
                                 </p>
                              )}
                              
                              {this.state.selectedEvent.data.link && (
                                 <p><strong>Meeting Link:</strong> 
                                    <Button 
                                       variant="outline-primary" 
                                       size="sm" 
                                       className="ms-2"
                                       onClick={() => window.open(this.state.selectedEvent.data.link, '_blank')}
                                    >
                                       Join Meeting
                                    </Button>
                                 </p>
                              )}
                           </div>
                        )}
                     </div>
                  )}
               </Modal.Body>
               <Modal.Footer>
                  <Button variant="secondary" onClick={this.handleCloseModal}>
                     Close
                  </Button>
                  <Button variant="primary" onClick={this.handleNavigateToEvent}>
                     {this.state.selectedEvent?.type === 'task' ? '📋 Go to Task' : '🤝 Open Meeting'}
                  </Button>
               </Modal.Footer>
            </Modal>
         </div>
      );
   }
}

// Connect to Redux store to get user data
const mapStateToProps = (state) => ({
   user: state.auth.auth.user
});

export default connect(mapStateToProps)(ModernCalendar);