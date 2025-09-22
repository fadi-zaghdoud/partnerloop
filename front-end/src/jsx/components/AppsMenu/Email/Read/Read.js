import React, { Fragment, useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import profileImage from "../../../../../images/avatar/1.jpg";

import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import EmailApiService, { getCurrentUserId, formatEmailDate } from "../../../../../services/EmailApiService";

const Read = () => {
  const { emailId } = useParams();
  const navigate = useNavigate();
  const userId = getCurrentUserId();
  
  const [email, setEmail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [emailStats, setEmailStats] = useState({});
  const [replyText, setReplyText] = useState("");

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
      console.log('🔍 Loading email with ID:', emailId);
      const response = await EmailApiService.getMessageById(emailId);
      console.log('📧 Email API Response:', response);
      
      if (response.success) {
        console.log('✅ Email data received:', response.data);
        setEmail(response.data);
        
        if (!response.data.isRead && response.data.to._id === userId) {
          await EmailApiService.markAsRead(emailId);
          setEmail(prev => ({ ...prev, isRead: true }));
        }
      } else {
        console.error('❌ API returned success: false');
        alert('Email not found');
        navigate('/email-inbox');
      }
    } catch (error) {
      console.error('❌ Error loading email:', error);
      console.error('❌ Error details:', error.response?.data || error.message);
      alert('Failed to load email');
      navigate('/email-inbox');
    } finally {
      setLoading(false);
    }
  };

  const loadEmailStats = async () => {
    try {
      const response = await EmailApiService.getEmailStats(userId);
      if (response.success) {
        setEmailStats(response.data);
      }
    } catch (error) {
      console.error('Error loading email stats:', error);
    }
  };

  const handleDeleteEmail = async () => {
    try {
      await EmailApiService.moveToTrash(emailId);
      alert('Email moved to trash');
      navigate('/email-inbox');
    } catch (error) {
      console.error('Error deleting email:', error);
      alert('Failed to delete email');
    }
  };

  const handleSendReply = async () => {
    if (!replyText.trim()) {
      alert('Please write a reply message');
      return;
    }

    try {
      const replyData = {
        to: email.from._id,
        subject: `Re: ${email.subject}`,
        body: replyText,
        priority: 'NORMAL'
      };
      
      const response = await EmailApiService.sendMessage(replyData);
      if (response.success) {
        alert('Reply sent successfully');
        setReplyText('');
      } else {
        alert('Failed to send reply');
      }
    } catch (error) {
      console.error('Error sending reply:', error);
      alert('Failed to send reply');
    }
  };

  if (loading) {
    return (
      <Fragment>
        <PageTitle pageContent="Email" activeMenu="Read" motherMenu="Email" />
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body text-center">
                <i className="fa fa-spinner fa-spin fa-2x"></i>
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
        <PageTitle pageContent="Email" activeMenu="Read" motherMenu="Email" />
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
                                  {emailStats.inbox || 0}
                                </span>
                              </Link>
                              <Link to="/email-sent" className="list-group-item">
                                <i className="fa fa-paper-plane font-18 align-middle me-2"></i>
                                Sent
                              </Link>
                              <Link to="/email-important" className="list-group-item">
                                <i className="fa fa-star font-18 align-middle me-2"></i>
                                Important
                                <span className="badge badge-danger badge-sm text-white float-end">
                                  {emailStats.important || 0}
                                </span>
                              </Link>
                              <Link to="/email-draft" className="list-group-item">
                                <i className="mdi mdi-file-document-box font-18 align-middle me-2"></i>
                                Draft
                              </Link>
                              <Link to="/email-trash" className="list-group-item">
                                <i className="fa fa-trash font-18 align-middle me-2"></i>
                                Trash
                              </Link>
                            </div>
                            <div className="mail-list rounded overflow-hidden mt-4">
                              <div className="intro-title d-flex justify-content-between my-0">
                                <h5>Categories</h5>
                                <i className="fa fa-chevron-down" aria-hidden="true"></i>
                              </div>
                              <Link to="/email-category/work" className="list-group-item">
                                <span className="icon-warning">
                                  <i className="fa fa-circle" aria-hidden="true"></i>
                                </span>
                                Work
                              </Link>
                              <Link to="/email-category/private" className="list-group-item">
                                <span className="icon-primary">
                                  <i className="fa fa-circle" aria-hidden="true"></i>
                                </span>
                                Private
                              </Link>
                              <Link to="/email-category/support" className="list-group-item">
                                <span className="icon-success">
                                  <i className="fa fa-circle" aria-hidden="true"></i>
                                </span>
                                Support
                              </Link>
                              <Link to="/email-category/social" className="list-group-item">
                                <span className="icon-dpink">
                                  <i className="fa fa-circle" aria-hidden="true"></i>
                                </span>
                                Social
                              </Link>
                            </div>
                          </div>
                    </div>
                    <div className="col-xl-9 col-lg-8">
                        <div className="email-right-box">
                          <div className="row">
                            <div className="col-12">
                              <div className="right-box-padding">
                                <div className="toolbar mb-4" role="toolbar">
                                  <div className="btn-group mb-1">
                                    <button
                                      type="button"
                                      className="btn btn-primary light px-3"
                                    >
                                      <i className="fa fa-archive"></i>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-primary light px-3"
                                    >
                                      <i className="fa fa-exclamation-circle"></i>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-primary light px-3"
                                      onClick={handleDeleteEmail}
                                      title="Move to Trash"
                                    >
                                      <i className="fa fa-trash"></i>
                                    </button>
                                  </div>
                                  <Dropdown className="btn-group mb-1">
                                    <Dropdown.Toggle
                                      type="button"
                                      className="btn btn-primary light dropdown-toggle px-3 ms-1"
                                      data-toggle="dropdown"
                                    >
                                      <i className="fa fa-folder"></i>
                                      <b className="caret m-l-5"></b>
                                    </Dropdown.Toggle>
                                    <Dropdown.Menu className="dropdown-menu">
                                      <Dropdown.Item
                                        as="a"
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Social
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        as="a"
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Promotions
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        as="a"
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Updates
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        as="a"
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Forums
                                      </Dropdown.Item>
                                    </Dropdown.Menu>
                                  </Dropdown>
                                  <Dropdown className="btn-group mb-1">
                                    <Dropdown.Toggle
                                      className="btn btn-primary light dropdown-toggle px-3 ms-1"
                                      data-toggle="dropdown"
                                    >
                                      <i className="fa fa-tag"></i>
                                    </Dropdown.Toggle>
                                    <Dropdown.Menu>
                                      <Dropdown.Item as="a">Updates</Dropdown.Item>
                                      <Dropdown.Item as="a">Social</Dropdown.Item>
                                      <Dropdown.Item as="a">Promotions</Dropdown.Item>
                                      <Dropdown.Item as="a">Forums</Dropdown.Item>
                                    </Dropdown.Menu>
                                  </Dropdown>
                                  <Dropdown className="btn-group mb-1">
                                    <Dropdown.Toggle
                                      type="button"
                                      className="btn btn-primary light dropdown-toggle v ms-1"
                                      data-toggle="dropdown"
                                    >
                                      More <span className="caret m-l-5"></span>
                                    </Dropdown.Toggle>
                                    <Dropdown.Menu className="dropdown-menu">
                                      <Dropdown.Item
                                        className="dropdown-item"
                                        onClick={() => EmailApiService.markAsUnread(emailId)}
                                      >
                                        Mark as Unread
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Add to Projects
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Add Star
                                      </Dropdown.Item>
                                      <Dropdown.Item
                                        className="dropdown-item"
                                        to="/email-read"
                                      >
                                        Mute
                                      </Dropdown.Item>
                                    </Dropdown.Menu>
                                  </Dropdown>
                                </div>
                                  <div className="read-content">
                                    <div className="media pt-3 d-sm-flex d-block justify-content-between">
                                      <div className="clearfix mb-3 d-flex">
                                        <img 
                                          className="me-3 rounded" 
                                          width="70" 
                                          alt="" 
                                          src={email.from.avatar || profileImage}
                                          onError={(e) => {
                                            e.target.src = profileImage;
                                          }}
                                        />
                                        <div className="media-body me-2">
                                          <h5 className="text-primary mb-0 mt-1">
                                            {email.from.firstName} {email.from.lastName}
                                          </h5>
                                          <p className="mb-0">{formatEmailDate(email.createdAt)}</p>
                                        </div>
                                      </div>	
                                      <div className="clearfix mb-3">
                                        <button
                                          className="btn btn-primary px-3 light me-2"
                                          onClick={() => {
                                            document.getElementById('reply-section')?.scrollIntoView({ behavior: 'smooth' });
                                          }}
                                        >
                                          <i className="fa fa-reply"></i>
                                        </button>
                                        <Link
                                          to="/email-inbox"
                                          className="btn btn-primary px-3 light me-2"
                                        >
                                          <i className="fas fa-arrow-left"></i>
                                        </Link>
                                        <button
                                          onClick={handleDeleteEmail}
                                          className="btn btn-primary px-3 light me-2"
                                        >
                                          <i className="fa fa-trash"></i>
                                        </button>
                                      </div>
                                    </div>
                                    <hr />
                                  <div className="media mb-2 mt-3">
                                    <div className="media-body">
                                      <span className="pull-end">{formatEmailDate(email.createdAt, true)}</span>
                                      <h5 className="my-1 text-primary">
                                        {email.subject}
                                      </h5>
                                      <div className="read-content-email d-flex align-items-center">
                                        <img 
                                          className="me-2 rounded" 
                                          width="30" 
                                          height="30" 
                                          alt="" 
                                          src={email.to.avatar || profileImage}
                                          onError={(e) => {
                                            e.target.src = profileImage;
                                          }}
                                        />
                                        <span>To: {email.to.firstName} {email.to.lastName}, {email.to.email}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="read-content-body">
                                    <h5 className="mb-4">Hi, {email.to.firstName},</h5>
                                    <div 
                                      className="mb-2"
                                      dangerouslySetInnerHTML={{ __html: email.body }}
                                    />
                                    <h5 className="pt-3">Kind Regards</h5>
                                    <p>{email.from.firstName} {email.from.lastName}</p>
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
                                            <Link to="#" className="text-muted">
                                              {attachment.filename || `Attachment-${index + 1}`}
                                            </Link>
                                          </div>
                                        ))}
                                      </div>
                                      <hr />
                                    </div>
                                  )}
                                  <div className="mb-3 pt-3" id="reply-section">
                                    <textarea
                                      name="write-email"
                                      id="write-email"
                                      cols="30"
                                      rows="5"
                                      className="form-control"
                                      placeholder="Write your reply here..."
                                      value={replyText}
                                      onChange={(e) => setReplyText(e.target.value)}
                                    ></textarea>
                                  </div>
                                </div>
                                <div className="text-end">
                                  <button 
                                    className="btn btn-primary" 
                                    type="button"
                                    onClick={handleSendReply}
                                  >
                                    Send Reply
                                  </button>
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
      </div>
    </Fragment>
  );
};

export default Read;
