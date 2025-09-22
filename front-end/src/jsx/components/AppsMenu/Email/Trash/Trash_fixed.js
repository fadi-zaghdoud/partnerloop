import React, { Fragment, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import EmailApiService, { getCurrentUserId, formatEmailDate, truncateText } from "../../../../../services/EmailApiService";

const Trash = () => {
  const navigate = useNavigate();
  const userId = getCurrentUserId();
  
  // Email state
  const [emails, setEmails] = useState([]);
  const [emailStats, setEmailStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Load emails and stats on component mount
  useEffect(() => {
    if (userId) {
      loadTrashEmails();
      loadEmailStats();
    }
  }, [userId, currentPage]);

  const loadTrashEmails = async () => {
    try {
      setLoading(true);
      const response = await EmailApiService.getTrashMessages(userId, currentPage, 10);
      if (response.success) {
        setEmails(response.data);
        setTotalPages(response.pagination?.pages || 1);
      }
    } catch (error) {
      console.error('Error loading trash emails:', error);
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

  const handleEmailClick = (email) => {
    navigate(`/email-read/${email._id}`, { 
      state: { 
        email,
        returnTo: '/email-trash' 
      } 
    });
  };

  const handleSelectEmail = (emailId) => {
    setSelectedEmails(prev => 
      prev.includes(emailId) 
        ? prev.filter(id => id !== emailId)
        : [...prev, emailId]
    );
  };

  const handleSelectAll = () => {
    if (selectedEmails.length === emails.length) {
      setSelectedEmails([]);
    } else {
      setSelectedEmails(emails.map(email => email._id));
    }
  };

  const handleRestoreEmail = async (emailId, e) => {
    e.stopPropagation();
    try {
      await EmailApiService.restoreFromTrash(emailId);
      loadTrashEmails();
      setSelectedEmails(prev => prev.filter(id => id !== emailId));
    } catch (error) {
      console.error('Error restoring email:', error);
    }
  };

  const handlePermanentDelete = async (emailId, e) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to permanently delete this email? This action cannot be undone.')) {
      try {
        await EmailApiService.permanentDelete(emailId);
        loadTrashEmails();
        setSelectedEmails(prev => prev.filter(id => id !== emailId));
      } catch (error) {
        console.error('Error permanently deleting email:', error);
      }
    }
  };

  const handleBulkRestore = async () => {
    if (selectedEmails.length === 0) return;
    
    try {
      await Promise.all(selectedEmails.map(emailId => EmailApiService.restoreFromTrash(emailId)));
      loadTrashEmails();
      setSelectedEmails([]);
    } catch (error) {
      console.error('Error restoring emails:', error);
    }
  };

  const handleBulkPermanentDelete = async () => {
    if (selectedEmails.length === 0) return;
    
    if (window.confirm(`Are you sure you want to permanently delete ${selectedEmails.length} email(s)? This action cannot be undone.`)) {
      try {
        await Promise.all(selectedEmails.map(emailId => EmailApiService.permanentDelete(emailId)));
        loadTrashEmails();
        setSelectedEmails([]);
      } catch (error) {
        console.error('Error permanently deleting emails:', error);
      }
    }
  };

  const renderPagination = () => {
    const pageNumbers = [];
    const maxPagesToShow = 5;
    const startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
    const endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <nav aria-label="Blog Pagination">
        <ul className="pagination style-1 justify-content-center">
          <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
            <button 
              className="page-link"
              onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
            >
              <i className="la la-angle-left"></i>
            </button>
          </li>
          
          {pageNumbers.map((number) => (
            <li key={number} className={`page-item ${currentPage === number ? 'active' : ''}`}>
              <button 
                className="page-link"
                onClick={() => setCurrentPage(number)}
              >
                {number}
              </button>
            </li>
          ))}

          <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
            <button
              className="page-link"
              onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              <i className="la la-angle-right"></i>
            </button>
          </li>
        </ul>
      </nav>
    );
  };

  return (
    <Fragment>
      <PageTitle activeMenu="Trash" motherMenu="Email" />
      
      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12">
            <div className="card">
              <div className="card-body">
                <div className="email-content">
                  <div className="email-left-box generic-width">
                    <div className="p-0">
                      <Link to="/email-compose" className="btn btn-primary btn-block">Compose</Link>
                    </div>
                    <div className="mail-list mt-4">
                      <Link to="/email-inbox" className="list-group-item">
                        <i className="fa fa-inbox font-18 align-middle mr-2"></i>
                        Inbox
                        <span className="badge badge-primary badge-sm float-right">{emailStats.inbox || 0}</span>
                      </Link>
                      <Link to="/email-sent" className="list-group-item">
                        <i className="fa fa-paper-plane font-18 align-middle mr-2"></i>
                        Sent
                        <span className="badge badge-success badge-sm float-right">{emailStats.sent || 0}</span>
                      </Link>
                      <Link to="/email-trash" className="list-group-item active">
                        <i className="fa fa-trash font-18 align-middle mr-2"></i>
                        Trash
                        <span className="badge badge-danger badge-sm float-right">{emailStats.trash || 0}</span>
                      </Link>
                    </div>
                  </div>
                  
                  <div className="email-right-box ms-0 ms-sm-4 ms-sm-0">
                    <div role="toolbar" className="toolbar ms-1 ms-sm-0">
                      <div className="btn-group mb-1">
                        <button
                          type="button"
                          onClick={handleSelectAll}
                          className="btn btn-primary light px-3"
                          title="Select All"
                        >
                          <i className="fa fa-check-square"></i>
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkRestore}
                          className="btn btn-success light px-3"
                          title="Restore Selected"
                          disabled={selectedEmails.length === 0}
                        >
                          <i className="fa fa-undo"></i>
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkPermanentDelete}
                          className="btn btn-danger light px-3"
                          title="Delete Permanently"
                          disabled={selectedEmails.length === 0}
                        >
                          <i className="fa fa-times"></i>
                        </button>
                      </div>
                      
                      <button
                        onClick={loadTrashEmails}
                        className="btn btn-primary light px-3 ms-auto"
                        title="Refresh"
                      >
                        <i className="fa fa-refresh"></i>
                      </button>
                    </div>

                    {/* Email List */}
                    <div className="email-list-container">
                      <style>
                        {`
                          .email-list-container {
                            background: #fff;
                            border-radius: 12px;
                            box-shadow: 0 2px 10px rgba(0,0,0,0.08);
                            overflow: hidden;
                            margin-top: 16px;
                          }
                          
                          .trash-email-item {
                            border-bottom: 1px solid #f0f0f0;
                            padding: 16px 20px;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            gap: 16px;
                            border-left: 4px solid #dc3545;
                            background-color: #f8f9fa;
                            opacity: 0.8;
                          }
                          
                          .trash-email-item:hover {
                            background-color: #e9ecef;
                            transform: translateX(2px);
                          }
                          
                          .trash-email-item.selected {
                            background-color: #f8d7da;
                            border-left: 4px solid #dc3545;
                          }
                          
                          .trash-avatar {
                            width: 40px;
                            height: 40px;
                            border-radius: 50%;
                            object-fit: cover;
                            border: 2px solid #e0e0e0;
                            flex-shrink: 0;
                            opacity: 0.7;
                          }
                          
                          .trash-email-content {
                            flex: 1;
                            min-width: 0;
                          }
                          
                          .trash-email-header {
                            display: flex;
                            align-items: center;
                            justify-content: space-between;
                            margin-bottom: 4px;
                          }
                          
                          .trash-sender-name {
                            font-weight: 600;
                            color: #6c757d;
                            font-size: 14px;
                            margin: 0;
                            text-decoration: line-through;
                          }
                          
                          .trash-email-subject {
                            font-size: 15px;
                            font-weight: 600;
                            color: #6c757d;
                            margin: 4px 0;
                            line-height: 1.3;
                            text-decoration: line-through;
                          }
                          
                          .trash-email-preview {
                            font-size: 13px;
                            color: #aaa;
                            line-height: 1.4;
                            margin: 0;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                          }
                          
                          .trash-email-meta {
                            display: flex;
                            align-items: center;
                            gap: 8px;
                            flex-shrink: 0;
                          }
                          
                          .trash-email-actions {
                            display: flex;
                            align-items: center;
                            gap: 8px;
                            opacity: 0.7;
                            transition: opacity 0.2s ease;
                          }
                          
                          .trash-email-item:hover .trash-email-actions {
                            opacity: 1;
                          }
                          
                          .empty-state, .loading-state {
                            text-align: center;
                            padding: 60px 20px;
                            color: #666;
                          }
                        `}
                      </style>
                      
                      {loading ? (
                        <div className="loading-state">
                          <i className="fa fa-spinner fa-spin fa-2x text-primary mb-3"></i>
                          <p className="text-muted">Loading trash emails...</p>
                        </div>
                      ) : emails.length === 0 ? (
                        <div className="empty-state">
                          <i className="fa fa-trash fa-4x text-muted mb-3"></i>
                          <h5 className="text-muted">Trash is empty</h5>
                          <p className="text-muted">No deleted emails found</p>
                          <button onClick={loadTrashEmails} className="btn btn-primary mt-2">
                            <i className="fa fa-refresh me-2"></i>Refresh
                          </button>
                        </div>
                      ) : (
                        emails.map((email) => (
                          <div
                            key={email._id}
                            className={`trash-email-item ${
                              selectedEmails.includes(email._id) ? 'selected' : ''
                            }`}
                            onClick={() => handleEmailClick(email)}
                          >
                            <div className="email-controls">
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={selectedEmails.includes(email._id)}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  handleSelectEmail(email._id);
                                }}
                              />
                            </div>
                            
                            <img 
                              src={email.from._id === userId ? 
                                (email.to.profileImage || email.to.profilePicture || '/images/avatar/1.jpg') :
                                (email.from.profileImage || email.from.profilePicture || '/images/avatar/1.jpg')
                              } 
                              alt={email.from._id === userId ? "Recipient" : "Sender"} 
                              className="trash-avatar"
                              onError={(e) => {
                                e.target.src = '/images/avatar/1.jpg';
                              }}
                            />
                            
                            <div className="trash-email-content">
                              <div className="trash-email-header">
                                <h6 className="trash-sender-name">
                                  {email.from._id === userId ? 
                                    `To: ${email.to.firstName} ${email.to.lastName}` :
                                    `From: ${email.from.firstName} ${email.from.lastName}`
                                  }
                                </h6>
                                <div className="trash-email-meta">
                                  <span className="badge bg-danger badge-sm">Deleted</span>
                                  <small className="text-muted">
                                    {formatEmailDate(email.createdAt)}
                                  </small>
                                </div>
                              </div>
                              
                              <h6 className="trash-email-subject">{email.subject}</h6>
                              <p className="trash-email-preview">
                                {truncateText(email.body, 100)}
                              </p>
                              
                              <div className="d-flex justify-content-between align-items-center mt-2">
                                <div className="d-flex align-items-center gap-3">
                                  {email.attachments && email.attachments.length > 0 && (
                                    <small className="text-muted">
                                      <i className="fa fa-paperclip me-1"></i>
                                      {email.attachments.length} attachment{email.attachments.length > 1 ? 's' : ''}
                                    </small>
                                  )}
                                </div>
                                
                                <div className="trash-email-actions">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRestoreEmail(email._id, e);
                                    }}
                                    className="btn btn-sm btn-outline-success me-1"
                                    title="Restore"
                                  >
                                    <i className="fa fa-undo"></i>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handlePermanentDelete(email._id, e);
                                    }}
                                    className="btn btn-sm btn-outline-danger"
                                    title="Delete Permanently"
                                  >
                                    <i className="fa fa-times"></i>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && renderPagination()}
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

export default Trash;
