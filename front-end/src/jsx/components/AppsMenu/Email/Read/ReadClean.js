import React, { Fragment, useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import profileImage from "../../../../../images/avatar/1.jpg";

import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import { emailService, getCurrentUserId, formatEmailDate } from "../../../../services/EmailApiService";

const Read = () => {
  const { emailId } = useParams(); // Get email ID from URL parameters
  const navigate = useNavigate();
  const userId = getCurrentUserId();
  
  // State for email data
  const [email, setEmail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [emailStats, setEmailStats] = useState({});

  // Load email data and stats on component mount
  useEffect(() => {
    if (emailId) {
      loadEmailData();
    }
    if (userId) {
      loadEmailStats();
    }
  }, [emailId, userId]);

  const loadEmailData = async () => {
    try {
      setLoading(true);
      const response = await emailService.getMessageById(emailId);
      if (response.success) {
        setEmail(response.data);
        
        // Mark as read if not already read
        if (!response.data.isRead && response.data.to._id === userId) {
          await emailService.markAsRead(emailId);
          setEmail(prev => ({ ...prev, isRead: true }));
        }
      }
    } catch (error) {
      console.error('Error loading email:', error);
      alert('Failed to load email');
      navigate('/email-inbox');
    } finally {
      setLoading(false);
    }
  };

  const loadEmailStats = async () => {
    try {
      const response = await emailService.getEmailStats(userId);
      if (response.success) {
        setEmailStats(response.data);
      }
    } catch (error) {
      console.error('Error loading email stats:', error);
    }
  };

  const handleReply = () => {
    if (email) {
      navigate('/email-compose', {
        state: {
          replyTo: email,
          subject: `Re: ${email.subject}`,
          recipientId: email.from._id,
          recipientName: `${email.from.firstName} ${email.from.lastName}`,
          recipientEmail: email.from.email
        }
      });
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this email?')) {
      try {
        await emailService.moveToTrash(emailId);
        alert('Email moved to trash');
        navigate('/email-inbox');
      } catch (error) {
        console.error('Error deleting email:', error);
        alert('Failed to delete email');
      }
    }
  };

  if (loading) {
    return (
      <Fragment>
        <PageTitle activeMenu="Read" motherMenu="Email" />
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body text-center">
                <div className="spinner-border" role="status">
                  <span className="sr-only">Loading...</span>
                </div>
                <p className="mt-2">Loading email...</p>
              </div>
            </div>
          </div>
        </div>
      </Fragment>
    );
  }

  if (!email) {
    return (
      <Fragment>
        <PageTitle activeMenu="Read" motherMenu="Email" />
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body text-center">
                <h4>Email not found</h4>
                <p>The email you're looking for could not be found.</p>
                <Link to="/email-inbox" className="btn btn-primary">
                  Back to Inbox
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Fragment>
    );
  }

  return (
    <Fragment>
      <PageTitle activeMenu="Read" motherMenu="Email" />
      <div className="row">
        <div className="col-lg-12">
          <div className="card">
            <div className="card-body">
              <div className="row">
                <div className="col-xxl-8 col-xl-9">
                  <div className="card-header border-0 pb-0 d-sm-flex d-block">
                    <div className="d-flex align-items-center">
                      <img 
                        src={email.from.profileImage || profileImage} 
                        alt="Profile" 
                        className="rounded-circle me-3" 
                        width="50" 
                        height="50" 
                      />
                      <div>
                        <h4 className="mb-0 text-black fs-18 font-w600">
                          {email.from.firstName} {email.from.lastName}
                        </h4>
                        <span className="fs-12">
                          {formatEmailDate(email.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-sm-0 mt-3">
                      <Dropdown className="dropdown ms-auto text-end">
                        <Dropdown.Toggle variant="" className="btn-link i-false">
                          <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              d="M11.0005 12C11.0005 12.5523 11.4482 13 12.0005 13C12.5528 13 13.0005 12.5523 13.0005 12C13.0005 11.4477 12.5528 11 12.0005 11C11.4482 11 11.0005 11.4477 11.0005 12Z"
                              fill="#262626"
                            />
                            <path
                              d="M11.0005 6C11.0005 6.55228 11.4482 7 12.0005 7C12.5528 7 13.0005 6.55228 13.0005 6C13.0005 5.44772 12.5528 5 12.0005 5C11.4482 5 11.0005 5.44772 11.0005 6Z"
                              fill="#262626"
                            />
                            <path
                              d="M11.0005 18C11.0005 18.5523 11.4482 19 12.0005 19C12.5528 19 13.0005 18.5523 13.0005 18C13.0005 17.4477 12.5528 17 12.0005 17C11.4482 17 11.0005 17.4477 11.0005 18Z"
                              fill="#262626"
                            />
                          </svg>
                        </Dropdown.Toggle>
                        <Dropdown.Menu className="dropdown-menu dropdown-menu-end">
                          <Dropdown.Item 
                            className="dropdown-item" 
                            onClick={handleReply}
                          >
                            <i className="fa fa-reply text-primary me-2"></i>
                            Reply
                          </Dropdown.Item>
                          <Dropdown.Item 
                            className="dropdown-item" 
                            onClick={handleDelete}
                          >
                            <i className="fa fa-trash text-danger me-2"></i>
                            Delete
                          </Dropdown.Item>
                        </Dropdown.Menu>
                      </Dropdown>
                    </div>
                  </div>
                  
                  <div className="card-body">
                    <div className="mb-4">
                      <h3 className="text-black mb-3">{email.subject}</h3>
                      <div className="d-flex flex-wrap align-items-center mb-3">
                        <span className="badge badge-primary me-2">
                          Priority: {email.priority || 'Normal'}
                        </span>
                        {email.isRead && (
                          <span className="badge badge-success me-2">Read</span>
                        )}
                        <span className="text-muted">
                          From: {email.from.email}
                        </span>
                      </div>
                    </div>
                    
                    <div className="mb-4">
                      <div className="email-content">
                        <div dangerouslySetInnerHTML={{ __html: email.content }} />
                      </div>
                    </div>
                    
                    {email.attachments && email.attachments.length > 0 && (
                      <div className="mb-4">
                        <h5>Attachments ({email.attachments.length})</h5>
                        <div className="attachment-list">
                          {email.attachments.map((attachment, index) => (
                            <div key={index} className="attachment-item d-flex align-items-center mb-2">
                              <i className="fa fa-file-o me-2"></i>
                              <span>{attachment.filename}</span>
                              <span className="text-muted ms-auto">
                                ({attachment.size ? `${(attachment.size / 1024).toFixed(1)} KB` : 'Unknown size'})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    <div className="d-flex flex-wrap mt-4">
                      <button 
                        className="btn btn-primary me-2 mb-2"
                        onClick={handleReply}
                      >
                        <i className="fa fa-reply me-2"></i>
                        Reply
                      </button>
                      <Link 
                        to="/email-inbox" 
                        className="btn btn-outline-secondary me-2 mb-2"
                      >
                        <i className="fa fa-arrow-left me-2"></i>
                        Back to Inbox
                      </Link>
                      <button 
                        className="btn btn-outline-danger mb-2"
                        onClick={handleDelete}
                      >
                        <i className="fa fa-trash me-2"></i>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="col-xxl-4 col-xl-3">
                  <div className="card-header border-0 pb-0">
                    <h4 className="text-black fs-20">Email Stats</h4>
                  </div>
                  <div className="card-body">
                    <div className="row">
                      <div className="col-12">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <span>Total Emails</span>
                          <span className="badge badge-primary">
                            {emailStats.total || 0}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <span>Unread</span>
                          <span className="badge badge-warning">
                            {emailStats.unread || 0}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <span>Sent</span>
                          <span className="badge badge-info">
                            {emailStats.sent || 0}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center">
                          <span>Trash</span>
                          <span className="badge badge-danger">
                            {emailStats.trash || 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Fragment>
  );
};

export default Read;
