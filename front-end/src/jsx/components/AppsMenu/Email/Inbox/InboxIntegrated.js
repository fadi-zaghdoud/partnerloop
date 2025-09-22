import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import { 
  getInboxEmails, 
  getEmailStats, 
  markEmailAsRead, 
  moveEmailToTrash,
  bulkMarkAsRead,
  bulkMoveToTrash,
  formatEmailDate,
  truncateText,
  getPriorityColor 
} from "../../../../services/EmailService";
import swal from "sweetalert";

const InboxIntegrated = () => {
  const user = useSelector((state) => state.auth.auth);
  
  // State management
  const [emails, setEmails] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState('all'); // all, read, unread
  const emailsPerPage = 10;

  // Load emails and stats on component mount
  useEffect(() => {
    if (user?.id) {
      loadEmails();
      loadStats();
    }
  }, [user, currentPage, filter]);

  const loadEmails = async () => {
    try {
      setLoading(true);
      const response = await getInboxEmails(user.id, {
        page: currentPage,
        limit: emailsPerPage,
        filter: filter
      });
      
      if (response.success) {
        setEmails(response.data);
        setTotalPages(response.pagination.pages);
      }
    } catch (error) {
      console.error("Error loading emails:", error);
      swal("Error", "Failed to load emails", "error");
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await getEmailStats(user.id);
      if (response.success) {
        setStats(response.data);
      }
    } catch (error) {
      console.error("Error loading stats:", error);
    }
  };

  const handleEmailClick = async (email) => {
    // Mark as read if unread
    if (!email.isRead) {
      try {
        await markEmailAsRead(email._id);
        // Update local state
        setEmails(prev => prev.map(e => 
          e._id === email._id ? { ...e, isRead: true } : e
        ));
        // Update stats
        setStats(prev => ({
          ...prev,
          unreadEmails: prev.unreadEmails - 1
        }));
      } catch (error) {
        console.error("Error marking email as read:", error);
      }
    }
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

  const handleBulkMarkAsRead = async () => {
    if (selectedEmails.length === 0) {
      swal("Info", "Please select emails first", "info");
      return;
    }
    
    try {
      await bulkMarkAsRead(selectedEmails);
      loadEmails();
      loadStats();
      setSelectedEmails([]);
    } catch (error) {
      console.error("Error in bulk mark as read:", error);
    }
  };

  const handleBulkMoveToTrash = async () => {
    if (selectedEmails.length === 0) {
      swal("Info", "Please select emails first", "info");
      return;
    }
    
    try {
      await bulkMoveToTrash(selectedEmails);
      loadEmails();
      loadStats();
      setSelectedEmails([]);
    } catch (error) {
      console.error("Error in bulk move to trash:", error);
    }
  };

  const handleTrashEmail = async (emailId) => {
    try {
      await moveEmailToTrash(emailId);
      loadEmails();
      loadStats();
    } catch (error) {
      console.error("Error moving email to trash:", error);
    }
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const renderPagination = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button
          key={i}
          onClick={() => handlePageChange(i)}
          className={`btn btn-sm me-1 ${i === currentPage ? 'btn-primary' : 'btn-outline-primary'}`}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="d-flex justify-content-between align-items-center mt-3">
        <div>
          Showing {((currentPage - 1) * emailsPerPage) + 1} to {Math.min(currentPage * emailsPerPage, stats.totalInbox)} of {stats.totalInbox} emails
        </div>
        <div>
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="btn btn-sm btn-outline-primary me-2"
          >
            Previous
          </button>
          {pages}
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="btn btn-sm btn-outline-primary ms-1"
          >
            Next
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <PageTitle activeMenu="Inbox" motherMenu="Email" pageContent="Email" />

      <div className="row">
        <div className="col-lg-12">
          <div className="card">
            <div className="card-body">
              <div className="row">
                <div className="col-xl-3 col-lg-4">
                  <div className="email-left-box">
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
                          {stats.totalInbox || 0}
                        </span>
                      </Link>
                      <Link to="/email-sent" className="list-group-item">
                        <i className="fa fa-paper-plane font-18 align-middle me-2"></i>
                        Sent
                        <span className="badge badge-secondary badge-sm float-end">
                          {stats.totalSent || 0}
                        </span>
                      </Link>
                      <Link to="/email-trash" className="list-group-item">
                        <i className="fa fa-trash font-18 align-middle me-2"></i>
                        Trash
                        <span className="badge badge-danger badge-sm float-end">
                          {stats.trashEmails || 0}
                        </span>
                      </Link>
                    </div>
                    
                    {/* Unread Count Display */}
                    {stats.unreadEmails > 0 && (
                      <div className="alert alert-info mt-3">
                        <i className="fa fa-envelope me-2"></i>
                        You have {stats.unreadEmails} unread email{stats.unreadEmails !== 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-xl-9 col-lg-8">
                  <div className="email-right-box ms-0 ms-sm-4 ms-sm-0">
                    
                    {/* Toolbar */}
                    <div className="toolbar mb-4" role="toolbar">
                      <div className="btn-group mb-1 me-2">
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
                          onClick={handleBulkMarkAsRead}
                          className="btn btn-primary light px-3"
                          title="Mark as Read"
                          disabled={selectedEmails.length === 0}
                        >
                          <i className="fa fa-envelope-open"></i>
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkMoveToTrash}
                          className="btn btn-primary light px-3"
                          title="Move to Trash"
                          disabled={selectedEmails.length === 0}
                        >
                          <i className="fa fa-trash"></i>
                        </button>
                      </div>
                      
                      {/* Filter Buttons */}
                      <div className="btn-group mb-1">
                        <button
                          onClick={() => handleFilterChange('all')}
                          className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`}
                        >
                          All
                        </button>
                        <button
                          onClick={() => handleFilterChange('unread')}
                          className={`btn btn-sm ${filter === 'unread' ? 'btn-primary' : 'btn-outline-primary'}`}
                        >
                          Unread
                        </button>
                        <button
                          onClick={() => handleFilterChange('read')}
                          className={`btn btn-sm ${filter === 'read' ? 'btn-primary' : 'btn-outline-primary'}`}
                        >
                          Read
                        </button>
                      </div>
                      
                      <button
                        onClick={loadEmails}
                        className="btn btn-primary light px-3 ms-auto"
                        title="Refresh"
                      >
                        <i className="fa fa-refresh"></i>
                      </button>
                    </div>

                    {/* Email List */}
                    <div className="email-list">
                      {loading ? (
                        <div className="text-center py-4">
                          <i className="fa fa-spinner fa-spin fa-2x"></i>
                          <p className="mt-2">Loading emails...</p>
                        </div>
                      ) : emails.length === 0 ? (
                        <div className="text-center py-4">
                          <i className="fa fa-inbox fa-3x text-muted mb-3"></i>
                          <h5>No emails found</h5>
                          <p className="text-muted">
                            {filter === 'unread' ? 'No unread emails' : 
                             filter === 'read' ? 'No read emails' : 'Your inbox is empty'}
                          </p>
                        </div>
                      ) : (
                        emails.map((email) => (
                          <div
                            key={email._id}
                            className={`message ${!email.isRead ? 'unread' : ''} ${selectedEmails.includes(email._id) ? 'selected' : ''}`}
                          >
                            <div className="d-flex align-items-center">
                              <div className="form-check me-3">
                                <input
                                  type="checkbox"
                                  className="form-check-input"
                                  checked={selectedEmails.includes(email._id)}
                                  onChange={() => handleSelectEmail(email._id)}
                                />
                              </div>
                              
                              <div
                                className="col-mail col-mail-1 flex-grow-1"
                                onClick={() => handleEmailClick(email)}
                                style={{ cursor: 'pointer' }}
                              >
                                <div className="d-flex align-items-center">
                                  <div className="email-sender me-3">
                                    <span 
                                      className={`d-block ${!email.isRead ? 'fw-bold' : ''}`}
                                    >
                                      {email.from.firstName} {email.from.lastName}
                                    </span>
                                    <small className="text-muted">
                                      {email.from.email}
                                    </small>
                                  </div>
                                  
                                  <div className="flex-grow-1">
                                    <div className="d-flex justify-content-between align-items-start">
                                      <div>
                                        <h6 className={`mb-1 ${!email.isRead ? 'fw-bold' : ''}`}>
                                          {email.subject}
                                        </h6>
                                        <p className="text-muted mb-0">
                                          {truncateText(email.body, 80)}
                                        </p>
                                      </div>
                                      
                                      <div className="d-flex align-items-center">
                                        {/* Priority Indicator */}
                                        {email.priority !== 'NORMAL' && (
                                          <span
                                            className="badge me-2"
                                            style={{ backgroundColor: getPriorityColor(email.priority) }}
                                          >
                                            {email.priority}
                                          </span>
                                        )}
                                        
                                        {/* Date */}
                                        <small className="text-muted me-2">
                                          {formatEmailDate(email.createdAt)}
                                        </small>
                                        
                                        {/* Actions */}
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleTrashEmail(email._id);
                                          }}
                                          className="btn btn-sm btn-outline-danger"
                                          title="Move to Trash"
                                        >
                                          <i className="fa fa-trash"></i>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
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
    </>
  );
};

export default InboxIntegrated;
