import React, { Fragment, useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import PageTitle from "../../../../layouts/PageTitle";
import EmailApiService, { getCurrentUserId, formatEmailDate, truncateText } from "../../../../../services/EmailApiService";
import profileImage from "../../../../../images/avatar/1.jpg";

const Inbox = () => {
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
    console.log('🔍 Inbox component mounted, userId:', userId);
    if (userId) {
      loadInboxEmails();
      loadEmailStats();
    } else {
      console.log('❌ No userId found, cannot load emails');
    }
  }, [userId, currentPage]);

  const loadInboxEmails = async () => {
    try {
      setLoading(true);
      console.log('📥 Loading inbox emails for userId:', userId);
      const response = await EmailApiService.getInboxMessages(userId, currentPage, 10);
      console.log('📥 Inbox response received:', response);
      if (response.success) {
        console.log('✅ Setting emails:', response.data);
        setEmails(response.data);
        setTotalPages(response.pagination?.pages || 1);
      } else {
        console.log('❌ Response not successful:', response);
      }
    } catch (error) {
      console.error('Error loading inbox emails:', error);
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
      console.log('📧 Clicked email:', email);
      console.log('🆔 Email ID:', email._id);
      console.log('🔗 Navigating to:', `/email-read/${email._id}`);
      
      // Mark as read if unread
      if (!email.isRead) {
        await EmailApiService.markAsRead(email._id);
        // Update local state
        setEmails(prev => prev.map(e => 
          e._id === email._id ? { ...e, isRead: true } : e
        ));
        // Refresh stats
        loadEmailStats();
      }
      
      // Navigate to read view with email ID
      navigate(`/email-read/${email._id}`);
    } catch (error) {
      console.error('Error handling email click:', error);
      // Still navigate even if marking as read fails
      navigate(`/email-read/${email._id}`);
    }
  };

  const handleDeleteEmail = async (emailId, e) => {
    e.stopPropagation(); // Prevent triggering email click
    try {
      await EmailApiService.moveToTrash(emailId);
      // Remove from local state
      setEmails(prev => prev.filter(email => email._id !== emailId));
      // Refresh stats
      loadEmailStats();
      alert('Email moved to trash');
    } catch (error) {
      console.error('Error moving email to trash:', error);
      alert('Failed to move email to trash');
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

  const handleBulkDelete = async () => {
    if (selectedEmails.length === 0) {
      alert('Please select emails first');
      return;
    }
    
    try {
      await Promise.all(selectedEmails.map(emailId => EmailApiService.moveToTrash(emailId)));
      // Remove from local state
      setEmails(prev => prev.filter(email => !selectedEmails.includes(email._id)));
      setSelectedEmails([]);
      loadEmailStats();
      alert(`${selectedEmails.length} emails moved to trash`);
    } catch (error) {
      console.error('Error in bulk delete:', error);
      alert('Failed to move emails to trash');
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
                          <Link to="/email-trash" className="list-group-item">
                            <i className="fa fa-trash font-18 align-middle me-2"></i>
                            Trash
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
                              loadInboxEmails();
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
                              onClick={() => {
                                selectedEmails.forEach(emailId => {
                                  const email = emails.find(e => e._id === emailId);
                                  if (email && !email.isRead) {
                                    EmailApiService.markAsRead(emailId);
                                  }
                                });
                                setEmails(prev => prev.map(e => 
                                  selectedEmails.includes(e._id) ? {...e, isRead: true} : e
                                ));
                                loadEmailStats();
                              }}
                              className="dropdown-item"
                            >
                              Mark as Read
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={() => {
                                selectedEmails.forEach(emailId => {
                                  EmailApiService.markAsUnread(emailId);
                                });
                                setEmails(prev => prev.map(e => 
                                  selectedEmails.includes(e._id) ? {...e, isRead: false} : e
                                ));
                                loadEmailStats();
                              }}
                              className="dropdown-item"
                            >

                              Mark as Unread
                            </Dropdown.Item>
                            <Dropdown.Item
                              onClick={handleBulkDelete}
                              className="dropdown-item text-danger"
                            >
                              Move to Trash
                            </Dropdown.Item>
                            <Dropdown.Item
                              to="/email-inbox"
                              className="dropdown-item"
                            >
                              Add Star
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
                            <p>No emails found</p>
                          </div>
                        ) : (
                          emails.map((email, index) => (
                            <div 
                              key={email._id} 
                              className={`message mb-3 pb-2 ${!email.isRead ? 'unread' : ''}`}
                              style={{ borderBottom: '1px solid #f0f0f0' }}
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
                                      <i className="fa fa-star" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                <div 
                                  className="col-mail col-mail-2"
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
                                    src={email.from.avatar || profileImage}
                                    onError={(e) => {
                                      e.target.src = profileImage;
                                    }}
                                  />
                                  <div style={{ paddingLeft: '0px' }}>
                                    <div className="subject" style={{ paddingLeft: '50px' }}>
                                      <strong>{email.from.firstName} {email.from.lastName}</strong> - {email.subject} - {truncateText(email.body, 80)}
                                    </div>
                                    <div className="date" style={{ paddingLeft: '50px' }}>
                                      {new Date(email.createdAt).toLocaleDateString()} {new Date(email.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
                                  to="/email-inbox"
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
                                  <Link className="page-link" to="/email-inbox">
                                    {number}
                                  </Link>
                                </li>
                              ))}

                              <li className="page-item page-indicator">
                                <Link
                                  className="page-link"
                                  to="/email-inbox"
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

export default Inbox;
