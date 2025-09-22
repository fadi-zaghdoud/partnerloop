import React, { Fragment, useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import DropFile from "./DropFile";

import PageTitle from "../../../../layouts/PageTitle";
import { Dropdown } from "react-bootstrap";
import EmailApiService, { getCurrentUserId } from "../../../../../services/EmailApiService";

const Compose = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userId = getCurrentUserId();
  const suggestionRef = useRef(null);
  
  // Form state
  const [formData, setFormData] = useState({
    to: '',
    subject: '',
    body: ''
  });
  
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailStats, setEmailStats] = useState({});
  
  // Search state for recipient field
  const [recipientSearch, setRecipientSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredUsers, setFilteredUsers] = useState([]);

  // Load users and stats on component mount
  useEffect(() => {
    loadUsers(); // Load users regardless of userId for testing
    if (userId) {
      loadEmailStats();
    }
    
    // Check if this is a reply and prefill form
    if (location.state) {
      const { recipientId, recipientName, recipientEmail, subject, originalMessage } = location.state;
      if (recipientId) {
        setFormData(prev => ({
          ...prev,
          to: recipientId,
          subject: subject || '',
          body: originalMessage ? `\n\n--- Original Message ---\n${originalMessage}` : ''
        }));
        setRecipientSearch(recipientName && recipientEmail ? `${recipientName} (${recipientEmail})` : '');
      }
    }
  }, [userId, location.state]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadUsers = async () => {
    try {
      const response = await EmailApiService.getUsers();
      
      if (response.status === 'success') {
        // Filter out current user
        const filteredUsers = response.data.users.filter(user => user._id !== userId);
        setUsers(filteredUsers);
        setFilteredUsers(filteredUsers);
      }
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadEmailStats = async () => {
    try {
      const response = await EmailApiService.getEmailStats(userId);
      if (response.status === 'success') {
        setEmailStats(response.data);
      }
    } catch (error) {
      console.error('Error loading email stats:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRecipientSearch = (e) => {
    const searchValue = e.target.value;
    setRecipientSearch(searchValue);
    
    // Filter users based on search
    if (searchValue.trim() === '') {
      setFilteredUsers(users);
      setShowSuggestions(false);
    } else {
      const filtered = users.filter(user => 
        user.firstName.toLowerCase().includes(searchValue.toLowerCase()) ||
        user.lastName.toLowerCase().includes(searchValue.toLowerCase()) ||
        user.email.toLowerCase().includes(searchValue.toLowerCase()) ||
        `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchValue.toLowerCase())
      );
      setFilteredUsers(filtered);
      setShowSuggestions(true);
    }
  };

  const selectRecipient = (user) => {
    setFormData(prev => ({
      ...prev,
      to: user._id
    }));
    setRecipientSearch(`${user.firstName} ${user.lastName} (${user.email})`);
    setShowSuggestions(false);
  };

  const clearRecipient = () => {
    setFormData(prev => ({
      ...prev,
      to: ''
    }));
    setRecipientSearch('');
    setShowSuggestions(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.to || !formData.subject || !formData.body) {
      alert('Please fill in all required fields (recipient, subject, and message)');
      return;
    }

    try {
      setSending(true);
      const emailData = {
        to: formData.to,
        subject: formData.subject,
        body: formData.body
      };
      console.log('📧 About to send email with data:', emailData);
      await EmailApiService.sendMessage(emailData);
      
      // Reset form
      setFormData({
        to: '',
        subject: '',
        body: ''
      });
      setRecipientSearch('');
      setShowSuggestions(false);
      
      alert('Email sent successfully!');
      
      // Navigate to inbox
      navigate('/email-inbox');
      
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleDiscard = () => {
    setFormData({
      to: '',
      subject: '',
      body: ''
    });
  };
  return (
    <Fragment>
      <PageTitle activeMenu="Compose" motherMenu="Email" pageContent="Email" />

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
						<div className="mail-list rounded  mt-4">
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
						  <Link to="/email-compose" className="list-group-item">
							<i className="fas fa-star font-18 align-middle me-2"></i>
							Important
							<span className="badge badge-danger text-white badge-sm float-end">
							  47
							</span>
						  </Link>
						  <Link to="/email-compose" className="list-group-item">
							<i className="mdi mdi-file-document-box font-18 align-middle me-2"></i>
							Draft
						  </Link>
						  <Link to="/email-trash" className="list-group-item">
							<i className="fa fa-trash font-18 align-middle me-2"></i>
							Trash
							<span className="badge badge-danger badge-sm float-end">
							  {emailStats.trashEmails || 0}
							</span>
						  </Link>
						</div>
						<div className="mail-list rounded overflow-hidden mt-4 ">
							<div className="intro-title d-flex justify-content-between my-0">
								<h5>Categories</h5>
								<i className="fa fa-chevron-down" aria-hidden="true"></i>
							</div>
						  <Link to="/email-inbox" className="list-group-item">
							<span className="icon-warning">
							  <i className="fa fa-circle" aria-hidden="true"></i>
							</span>
							Work
						  </Link>
						  <Link to="/email-inbox" className="list-group-item">
							<span className="icon-primary">
							  <i className="fa fa-circle" aria-hidden="true"></i>
							</span>
							Private
						  </Link>
						  <Link to="/email-inbox" className="list-group-item">
							<span className="icon-success">
							  <i className="fa fa-circle" aria-hidden="true"></i>
							</span>
							Support
						  </Link>
						  <Link to="/email-inbox" className="list-group-item">
							<span className="icon-dpink">
							  <i className="fa fa-circle" aria-hidden="true"></i>
							</span>
							Social
						  </Link>
						</div>
					  </div>
					</div>
					<div className="col-xl-9 col-lg-8">
						<div className="email-right-box ms-0 ms-sm-4 ms-sm-0">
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
									to="/email-compose"
								  >
									Social
								  </Dropdown.Item>
								  <Dropdown.Item
									as="a"
									className="dropdown-item"
									to="/email-compose"
								  >
									Promotions
								  </Dropdown.Item>
								  <Dropdown.Item
									as="a"
									className="dropdown-item"
									to="/email-compose"
								  >
									Updates
								  </Dropdown.Item>
								  <Dropdown.Item
									as="a"
									className="dropdown-item"
									to="/email-compose"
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
									to="/email-compose"
								  >
									Mark as Unread
								  </Dropdown.Item>
								  <Dropdown.Item
									className="dropdown-item"
									to="/email-compose"
								  >
									Add to Projects
								  </Dropdown.Item>
								  <Dropdown.Item
									className="dropdown-item"
									to="/email-compose"
								  >
									Add Star
								  </Dropdown.Item>
								  <Dropdown.Item
									className="dropdown-item"
									to="/email-compose"
								  >
									Mute
								  </Dropdown.Item>
								</Dropdown.Menu>
							  </Dropdown>
							</div>
							<div className="compose-content">
							  <form onSubmit={handleSubmit}>
								<div className="form-group mb-3 position-relative" ref={suggestionRef}>
								  <div className="input-group">
									<input
									  type="text"
									  value={recipientSearch}
									  onChange={handleRecipientSearch}
									  onFocus={() => setShowSuggestions(recipientSearch.trim() !== '')}
									  className="form-control bg-transparent"
									  placeholder="Search recipient by name or email..."
									  required={!formData.to}
									/>
									{formData.to && (
									  <button
										type="button"
										onClick={clearRecipient}
										className="btn btn-outline-secondary"
										style={{borderLeft: 'none'}}
									  >
										<i className="fa fa-times"></i>
									  </button>
									)}
								  </div>
								  
								  {/* Suggestions dropdown */}
								  {showSuggestions && filteredUsers.length > 0 && (
									<div className="position-absolute w-100 bg-white border border-top-0 shadow-sm" style={{zIndex: 1000, maxHeight: '200px', overflowY: 'auto'}}>
									  {filteredUsers.slice(0, 10).map(user => (
										<div
										  key={user._id}
										  onClick={() => selectRecipient(user)}
										  className="p-2 border-bottom cursor-pointer hover-bg-light"
										  style={{cursor: 'pointer'}}
										  onMouseEnter={(e) => e.target.style.backgroundColor = '#f8f9fa'}
										  onMouseLeave={(e) => e.target.style.backgroundColor = 'white'}
										>
										  <div className="d-flex align-items-center">
											<div className="me-2">
											  <img 
												src={user.avatar || '/images/avatar/1.jpg'} 
												alt="Profile" 
												className="rounded-circle" 
												width="30" 
												height="30"
												onError={(e) => {
												  e.target.src = '/images/avatar/1.jpg'; // Fallback to default
												}}
											  />
											</div>
											<div>
											  <div className="fw-semibold">{user.firstName} {user.lastName}</div>
											  <div className="text-muted small">{user.email}</div>
											</div>
										  </div>
										</div>
									  ))}
									  {filteredUsers.length > 10 && (
										<div className="p-2 text-muted text-center small">
										  Showing first 10 results. Keep typing to narrow down...
										</div>
									  )}
									</div>
								  )}
								  
								  {/* No results message */}
								  {showSuggestions && filteredUsers.length === 0 && recipientSearch.trim() !== '' && (
									<div className="position-absolute w-100 bg-white border border-top-0 shadow-sm p-3 text-center text-muted" style={{zIndex: 1000}}>
									  No users found matching "{recipientSearch}"
									</div>
								  )}
								</div>
								<div className="form-group mb-3">
								  <input
									type="text"
									name="subject"
									value={formData.subject}
									onChange={handleInputChange}
									className="form-control bg-transparent"
									placeholder="Subject:"
									required
								  />
								</div>
								<div className="form-group mb-3">
								  <textarea
									name="body"
									value={formData.body}
									onChange={handleInputChange}
									className="textarea_editor form-control bg-transparent"
									rows="8"
									placeholder="Enter text ..."
									required
								  ></textarea>
								</div>
							  </form>
							  <h5 className="mb-4">
								<i className="fa fa-paperclip"></i> Attatchment
							  </h5>
							  <DropFile />
							</div>
							<div className="text-left mt-4 mb-5">
							  <button
								className="btn btn-primary btn-sl-sm me-2"
								type="submit"
								onClick={handleSubmit}
								disabled={sending}
							  >
								<span className="me-2">
								  <i className="fa fa-paper-plane"></i>
								</span>
								{sending ? 'Sending...' : 'Send'}
							  </button>
							  <button
								className="btn btn-danger light btn-sl-sm"
								type="button"
								onClick={handleDiscard}
							  >
								<span className="me-2">
								  <i className="fa fa-times" aria-hidden="true"></i>
								</span>
								Discard
							  </button>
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

export default Compose;
