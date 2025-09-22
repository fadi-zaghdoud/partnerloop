import React, { Fragment, useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import EmailApiService, { getCurrentUserId, truncateText } from "../../../../../services/EmailApiService";
import profileImage from "../../../../../images/avatar/1.jpg";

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
  
  // Existing pagination state
  const [data, setData] = useState([]);
  const sort = 8;
  const activePag = useRef(0);
  const [test, settest] = useState(0);

  // Load emails and stats on component mount
  useEffect(() => {
    console.log('🗑️ Trash component mounted, userId:', userId);
    if (userId) {
      loadTrashEmails();
      loadEmailStats();
    } else {
      console.log('❌ No userId found, cannot load emails');
    }
  }, [userId, currentPage]);

  const loadTrashEmails = async () => {
    try {
      setLoading(true);
      console.log('🗑️ Loading trash emails for userId:', userId);
      const response = await EmailApiService.getTrashMessages(userId, currentPage, 10);
      console.log('🗑️ Trash response received:', response);
      if (response.success) {
        console.log('✅ Setting emails:', response.data);
        setEmails(response.data);
        setTotalPages(response.pagination?.pages || 1);
      } else {
        console.log('❌ Response not successful:', response);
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

  const handleEmailClick = async (email) => {
    try {
      console.log('📧 Clicked trash email:', email);
      console.log('🆔 Email ID:', email._id);
      console.log('🔗 Navigating to:', `/email-read/${email._id}`);
      
      // Navigate to read view with email ID
      navigate(`/email-read/${email._id}`);
    } catch (error) {
      console.error('Error handling email click:', error);
      // Still navigate even if there's an error
      navigate(`/email-read/${email._id}`);
    }
  };

  const handleRestoreEmail = async (emailId, e) => {
    e.stopPropagation();
    console.log('🔧 DEBUG: handleRestoreEmail called with emailId:', emailId);
    console.log('🔧 DEBUG: EmailApiService object:', EmailApiService);
    console.log('🔧 DEBUG: restoreFromTrash function:', EmailApiService.restoreFromTrash);
    
    try {
      console.log('🔧 DEBUG: About to call restoreFromTrash...');
      const result = await EmailApiService.restoreFromTrash(emailId);
      console.log('🔧 DEBUG: restoreFromTrash result:', result);
      
      // Remove from local state
      setEmails(prev => prev.filter(email => email._id !== emailId));
      // Refresh stats
      loadEmailStats();
      alert('Email restored successfully');
    } catch (error) {
      console.error('🔧 DEBUG: Error in handleRestoreEmail:', error);
      console.error('Error restoring email:', error);
      alert('Failed to restore email');
    }
  };

  const handlePermanentDelete = async (emailId, e) => {
    e.stopPropagation();
    console.log('🔧 DEBUG: handlePermanentDelete called with emailId:', emailId);
    console.log('🔧 DEBUG: EmailApiService object:', EmailApiService);
    console.log('🔧 DEBUG: deleteMessagePermanently function:', EmailApiService.deleteMessagePermanently);
    
    if (window.confirm('Are you sure you want to permanently delete this email? This action cannot be undone.')) {
      try {
        console.log('🔧 DEBUG: About to call deleteMessagePermanently...');
        const result = await EmailApiService.deleteMessagePermanently(emailId);
        console.log('🔧 DEBUG: deleteMessagePermanently result:', result);
        
        // Remove from local state
        setEmails(prev => prev.filter(email => email._id !== emailId));
        // Refresh stats
        loadEmailStats();
        alert('Email permanently deleted');
      } catch (error) {
        console.error('🔧 DEBUG: Error in handlePermanentDelete:', error);
        console.error('Error permanently deleting email:', error);
        alert('Failed to permanently delete email');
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

  const handleBulkRestore = async () => {
    if (selectedEmails.length === 0) {
      alert('Please select emails first');
      return;
    }
    
    try {
      await Promise.all(selectedEmails.map(emailId => EmailApiService.restoreFromTrash(emailId)));
      // Remove from local state
      setEmails(prev => prev.filter(email => !selectedEmails.includes(email._id)));
      setSelectedEmails([]);
      loadEmailStats();
      alert(`${selectedEmails.length} emails restored`);
    } catch (error) {
      console.error('Error in bulk restore:', error);
      alert('Failed to restore emails');
    }
  };

  const handleBulkPermanentDelete = async () => {
    if (selectedEmails.length === 0) {
      alert('Please select emails first');
      return;
    }
    
    if (window.confirm(`Are you sure you want to permanently delete ${selectedEmails.length} email(s)? This action cannot be undone.`)) {
      try {
        await Promise.all(selectedEmails.map(emailId => EmailApiService.deleteMessagePermanently(emailId)));
        // Remove from local state
        setEmails(prev => prev.filter(email => !selectedEmails.includes(email._id)));
        setSelectedEmails([]);
        loadEmailStats();
        alert(`${selectedEmails.length} emails permanently deleted`);
      } catch (error) {
        console.error('Error in bulk permanent delete:', error);
        alert('Failed to permanently delete emails');
      }
    }
  };

  // Active data
  const chageData = (frist, sec) => {
    for (var i = 0; i < data.length; ++i) {
      if (i >= frist && i < sec) {
        data[i].classList.remove("d-none");
      } else {
        data[i].classList.add("d-none");
      }
    }
  };
  // use effect
  useEffect(() => {
    setData(document.querySelectorAll(".email-right-box .email-list .message"));
    //chackboxFun();
  }, [test]);
  // Active pagginarion
  activePag.current === 0 && chageData(0, sort);
  // paggination
  let paggination = Array(Math.ceil(data.length / sort))
    .fill()
    .map((_, i) => i + 1);

  // Active paggination & chage data
  const onClick = (i) => {
    activePag.current = i;
    chageData(activePag.current * sort, (activePag.current + 1) * sort);
    settest(i);
  };
  const chackbox = document.querySelectorAll(".message input");
  const motherChackBox = document.querySelector("#checkbox1");
  const chackboxFun = (type) => {
    for (let i = 0; i < chackbox.length; i++) {
      const element = chackbox[i];
      if (type === "all") {
        if (motherChackBox.checked) {
          element.checked = true;
        } else {
          element.checked = false;
        }
      } else {
        if (!element.checked) {
          motherChackBox.checked = false;
          break;
        } else {
          motherChackBox.checked = true;
        }
      }
    }
  };
  return (
    <Fragment>
      <PageTitle activeMenu="Trash" motherMenu="Email" pageContent="Email" />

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
                          <Link to="/email-inbox" className="list-group-item">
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
                            <span className="badge badge-danger text-white badge-sm float-end">
                              {emailStats.important || 0}
                            </span>
                          </Link>
                          <Link to="/email-draft" className="list-group-item">
                            <i className="mdi mdi-file-document-box font-18 align-middle me-2"></i>
                            Draft
                          </Link>
                          <Link to="/email-trash" className="list-group-item active">
                            <i className="fa fa-trash font-18 align-middle me-2"></i>
                            Trash
                            <span className="badge badge-danger text-white badge-sm float-end">
                              {emailStats.trash || 0}
                            </span>
                          </Link>
                        </div>
                        
                        <div className="mail-list rounded overflow-hidden mt-4">
                          <div className="intro-title d-flex justify-content-between my-0">
                            <h5>Categories</h5>
                            <i className="icon-arrow-down" aria-hidden="true"></i>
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
                      <div role="toolbar" className="toolbar ms-1 ms-sm-0">
                        <div className="btn-group mb-1 me-1 ms-1">
                          <div className="form-check custom-checkbox">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              id="checkbox1"
                              onClick={() => chackboxFun("all")}
                            />
                            <label
                              className="form-check-label"
                              htmlFor="checkbox1"
                            ></label>
                          </div>
                        </div>
                        <div className="btn-group mb-1">
                          <button
                            className="btn btn-primary light px-3"
                            type="button"
                            onClick={() => {
                              loadTrashEmails();
                              loadEmailStats();
                            }}
                            title="Refresh"
                          >
                            <i className="ti-reload"></i>
                          </button>
                        </div>
                        <Dropdown className="btn-group mb-1">
                          <Dropdown.Toggle
                            aria-expanded="false"
                            data-toggle="dropdown"
                            className="btn btn-primary px-3 light dropdown-toggle ms-1"
                            type="button"
                          >
                            More <span className="caret"></span>
                          </Dropdown.Toggle>
                          <Dropdown.Menu className="dropdown-menu">
                            <Dropdown.Item
                              onClick={handleBulkRestore}
                              className="dropdown-item text-success"
                            >
                              Restore Selected
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={handleBulkPermanentDelete}
                              className="dropdown-item text-danger"
                            >
                              Delete Permanently
                            </Dropdown.Item>
                            <Dropdown.Item
                              to="/email-trash"
                              className="dropdown-item"
                            >
                              Empty Trash
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown>
                      </div>
                      <div className="email-list mt-3">
                        {loading ? (
                          <div className="text-center p-4">
                            <i className="fa fa-spinner fa-spin"></i> Loading...
                          </div>
                        ) : emails.length === 0 ? (
                          <div className="text-center p-4">
                            <i className="fa fa-trash fa-3x text-muted mb-3"></i>
                            <h5>Trash is empty</h5>
                            <p className="text-muted">No deleted emails found</p>
                          </div>
                        ) : (
                          emails.map((email, index) => (
                            <div 
                              key={email._id} 
                              className={`message mb-3 pb-2 ${!email.isRead ? 'unread' : ''}`}
                              style={{opacity: 0.7, borderLeft: '4px solid #dc3545', borderBottom: '1px solid #f0f0f0'}}
                            >
                              <div>
                                <div className="d-flex message-single">
                                  <div className="ps-1 align-self-center">
                                    <div className="form-check custom-checkbox">
                                      <input
                                        type="checkbox"
                                        className="form-check-input"
                                        checked={selectedEmails.includes(email._id)}
                                        onChange={(e) => {
                                          e.stopPropagation();
                                          handleSelectEmail(email._id);
                                        }}
                                        id={`checkbox${index + 2}`}
                                        onClick={() => chackboxFun()}
                                      />
                                      <label
                                        className="form-check-label"
                                        htmlFor={`checkbox${index + 2}`}
                                      />
                                    </div>
                                  </div>
                                  <div className="ms-2">
                                    <button className="border-0 bg-transparent align-middle p-0">
                                      <i className="fa fa-star" aria-hidden="true" style={{color: '#ccc'}} />
                                    </button>
                                  </div>
                                  
                                  {/* Email content - clickable area */}
                                  <div 
                                    className="col-mail col-mail-2 flex-grow-1"
                                    onClick={() => handleEmailClick(email)}
                                    style={{
                                      cursor: 'pointer',
                                      display: 'grid !important',
                                      gridTemplateColumns: '40px 1fr !important',
                                      gap: '40px !important',
                                      alignItems: 'center !important',
                                      padding: '10px 0 !important',
                                      position: 'relative !important',
                                      left: 'auto !important',
                                      right: 'auto !important',
                                      top: 'auto !important',
                                      bottom: 'auto !important'
                                    }}
                                  >
                                    <img 
                                      className="rounded" 
                                      width="40" 
                                      height="40" 
                                      alt="" 
                                      src={email.from._id === userId ? (email.to.avatar || profileImage) : (email.from.avatar || profileImage)}
                                      onError={(e) => {
                                        e.target.src = profileImage;
                                      }}
                                      style={{opacity: 0.5}}
                                    />
                                    <div style={{ paddingLeft: '0px' }}>
                                      <div className="subject" style={{ paddingLeft: '50px', textDecoration: 'line-through', color: '#6c757d' }}>
                                        <strong>
                                          {email.from._id === userId ? 
                                            `To: ${email.to.firstName} ${email.to.lastName}` :
                                            `From: ${email.from.firstName} ${email.from.lastName}`
                                          }
                                        </strong> - {email.subject} - {truncateText(email.body, 80)}
                                      </div>
                                      <div className="date" style={{ paddingLeft: '50px' }}>
                                        <span className="badge bg-danger me-2">Deleted</span>
                                        {new Date(email.createdAt).toLocaleDateString()} {new Date(email.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </div>
                                    </div>
                                  </div>

                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="row mt-4">
                        <div className="col-12 ps-3">
                          <nav>
                            <ul className="pagination pagination-gutter pagination-primary pagination-sm no-bg">
                              <li className="page-item page-indicator">
                                <Link
                                  className="page-link"
                                  to="/email-trash"
                                  onClick={() =>
                                    activePag.current > 0 &&
                                    onClick(activePag.current - 1)
                                  }
                                >
                                  <i className="la la-angle-left"></i>
                                </Link>
                              </li>
                              {paggination.map((number, i) => (
                                <li
                                  key={i}
                                  className={`page-item  ${
                                    activePag.current === i ? "active" : ""
                                  } `}
                                  onClick={() => onClick(i)}
                                >
                                  <Link className="page-link" to="/email-trash">
                                    {number}
                                  </Link>
                                </li>
                              ))}

                              <li className="page-item page-indicator">
                                <Link
                                  className="page-link"
                                  to="/email-trash"
                                  onClick={() =>
                                    activePag.current + 1 < paggination.length &&
                                    onClick(activePag.current + 1)
                                  }
                                >
                                  <i className="la la-angle-right"></i>
                                </Link>
                              </li>
                            </ul>
                          </nav>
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

export default Trash;
