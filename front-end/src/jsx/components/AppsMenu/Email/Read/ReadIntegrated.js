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

  const handleDeleteEmail = async () => {
    try {
      await emailService.moveToTrash(emailId);
      alert('Email moved to trash');
      navigate('/email-inbox');
    } catch (error) {
      console.error('Error moving email to trash:', error);
      alert('Failed to move email to trash');
    }
  };

  const handleReply = () => {
    if (email) {
      // Navigate to compose with prefilled data
      navigate('/email-compose', { 
        state: { 
          replyTo: email._id,
          to: email.from._id,
          subject: `Re: ${email.subject}`,
          originalMessage: email.body
        }
      });
    }
  };

  if (loading) {
    return (
      <Fragment>
        <PageTitle pageContent="Email" activeMenu="Read" motherMenu="Email" />
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body">
                <div className="text-center py-4">
                  <i className="fa fa-spinner fa-spin fa-2x"></i>
                  <p className="mt-2">Loading email...</p>
                </div>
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
        <PageTitle pageContent="Email" activeMenu="Read" motherMenu="Email" />
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body">
                <div className="text-center py-4">
                  <h5>Email not found</h5>
                  <Link to="/email-inbox" className="btn btn-primary">
                    Back to Inbox
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Fragment>
    );
  }

  return (
    <Fragment>
      <PageTitle pageContent="Email" activeMenu="Read" motherMenu="Email" />
      <div className="row">
        <div className="col-lg-12">
          <div className="card">
            <div className="card-body">
                <div className="row">
                    <div className="col-xl-3 col-lg-4">
                      <div className="email-left-box generic-width px-0 mb-5">
                            <div className="p-0">
                              <Link
                                to="/email-compose"
                                className="btn btn-primary btn-block"
                              >
                                Compose
                              </Link>
                            </div>
                            <div className="mail-list rounded mt-4">
                              <Link to="/email-inbox" className="list-group-item active">
                                <i className="fa fa-inbox font-18 align-middle me-2"></i>
                                Inbox
                                <span className="badge badge-primary badge-sm float-end">
                                  {emailStats.totalInbox || 0}
                                </span>
                              </Link>
                              <Link to="/email-sent" className="list-group-item">
                                <i className="fa fa-paper-plane font-18 align-middle me-2"></i>
                                Sent
                                <span className="badge badge-secondary badge-sm float-end">
                                  {emailStats.totalSent || 0}
                                </span>
                              </Link>
                              <Link to="/email-trash" className="list-group-item">
                                <i className="fa fa-trash font-18 align-middle me-2"></i>
                                Trash
                                <span className="badge badge-danger badge-sm float-end">
                                  {emailStats.trashEmails || 0}
                                </span>
                              </Link>
                            </div>
                      </div>
                    </div>
                    <div className="col-xl-9 col-lg-8">
                      <div className="email-right-box ms-0 ms-sm-4 ms-sm-0">
                        <div className="toolbar mb-4" role="toolbar">
                          <div className="btn-group mb-1">
                            <Link to="/email-inbox" className="btn btn-primary light px-3">
                              <i className="fa fa-arrow-left"></i>
                            </Link>
                            <button
                              type="button"
                              onClick={handleDeleteEmail}
                              className="btn btn-primary light px-3"
                              title="Move to Trash"
                            >
                              <i className="fa fa-trash"></i>
                            </button>
                          </div>
                        </div>
                        
                        <div className="read-content">
                          <div className="media pt-3 d-sm-flex d-block justify-content-between">
                            <div className="clearfix mb-3 d-flex">
                              <img className="me-3 rounded" width="70" alt="" src={profileImage}/>
                              <div className="media-body me-2">
                                <h5 className="text-primary mb-0 mt-1">
                                  {email.from.firstName} {email.from.lastName}
                                </h5>
                                <p className="mb-0">{formatEmailDate(email.createdAt)}</p>
                              </div>
                            </div>	
                            <div className="clearfix mb-3">
                              <button
                                onClick={handleReply}
                                className="btn btn-primary px-3 light me-2"
                                title="Reply"
                              >
                                <i className="fa fa-reply"></i>
                              </button>
                              <Link
                                to="/email-inbox"
                                className="btn btn-primary px-3 light me-2"
                                title="Back to Inbox"
                              >
                                <i className="fas fa-arrow-left"></i>
                              </Link>
                              <button
                                onClick={handleDeleteEmail}
                                className="btn btn-primary px-3 light me-2"
                                title="Delete"
                              >
                                <i className="fa fa-trash"></i>
                              </button>
                            </div>
                          </div>
                          <hr />
                          
                          <div className="media mb-2 mt-3">
                            <div className="media-body">
                              <span className="pull-end">
                                {new Date(email.createdAt).toLocaleTimeString([], { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </span>
                              <h5 className="my-1 text-primary">
                                {email.subject}
                              </h5>
                              <p className="read-content-email">
                                To: {email.to.firstName} {email.to.lastName} ({email.to.email})
                              </p>
                            </div>
                          </div>
                          
                          <div className="read-content-body">
                            <div style={{ whiteSpace: 'pre-wrap' }}>
                              {email.body}
                            </div>
                            
                            {email.priority && email.priority !== 'NORMAL' && (
                              <div className="mt-3">
                                <span className={`badge ${
                                  email.priority === 'HIGH' ? 'badge-warning' : 
                                  email.priority === 'URGENT' ? 'badge-danger' : 'badge-info'
                                }`}>
                                  Priority: {email.priority}
                                </span>
                              </div>
                            )}
                            
                            <hr />
                          </div>
                          
                          {email.attachments && email.attachments.length > 0 && (
                            <div className="read-content-attachment">
                              <h6>
                                <i className="fa fa-download mb-2"></i>
                                Attachments
                                <span>({email.attachments.length})</span>
                              </h6>
                              <div className="row attachment">
                                {email.attachments.map((attachment, index) => (
                                  <div key={index} className="col-auto">
                                    <a 
                                      href={attachment.url} 
                                      className="text-muted"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      {attachment.name}
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          <hr />
                          <div className="mb-3 pt-3">
                            <textarea
                              name="write-email"
                              id="write-email"
                              cols="30"
                              rows="5"
                              className="form-control"
                              placeholder="Write your reply..."
                            ></textarea>
                          </div>
                        </div>
                        
                        <div className="text-end">
                          <button 
                            className="btn btn-primary me-2" 
                            type="button"
                            onClick={handleReply}
                          >
                            Reply
                          </button>
                          <Link to="/email-inbox" className="btn btn-secondary">
                            Back to Inbox
                          </Link>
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
