import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import DropFile from "./DropFile";
import PageTitle from "../../../../layouts/PageTitle";
import { Dropdown } from "react-bootstrap";
import { sendEmail, getUsers } from "../../../../services/EmailService";
import swal from "sweetalert";

const ComposeEmail = () => {
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.auth);
  
  // Form state
  const [formData, setFormData] = useState({
    to: "",
    subject: "",
    body: "",
    priority: "NORMAL"
  });
  
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  // Load users for recipient selection
  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await getUsers();
      if (response.success) {
        // Filter out current user
        const filteredUsers = response.data.filter(u => u._id !== user.id);
        setUsers(filteredUsers);
      }
    } catch (error) {
      console.error("Error loading users:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.to || !formData.subject || !formData.body) {
      swal("Error", "Please fill in all required fields", "error");
      return;
    }

    try {
      setSending(true);
      await sendEmail(formData);
      
      // Reset form
      setFormData({
        to: "",
        subject: "",
        body: "",
        priority: "NORMAL"
      });
      
      // Navigate to sent emails or inbox
      navigate("/email-inbox");
      
    } catch (error) {
      console.error("Error sending email:", error);
    } finally {
      setSending(false);
    }
  };

  const handleSaveDraft = () => {
    // Save to localStorage for now - can be enhanced to save to backend
    localStorage.setItem('emailDraft', JSON.stringify(formData));
    swal("Success", "Draft saved!", "success");
  };

  const loadDraft = () => {
    const draft = localStorage.getItem('emailDraft');
    if (draft) {
      const draftData = JSON.parse(draft);
      setFormData(draftData);
      swal("Success", "Draft loaded!", "success");
    } else {
      swal("Info", "No draft found", "info");
    }
  };

  return (
    <>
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
                    <div className="mail-list rounded mt-4">
                      <Link to="/email-inbox" className="list-group-item">
                        <i className="fa fa-inbox font-18 align-middle me-2"></i>
                        Inbox
                      </Link>
                      <Link to="/email-sent" className="list-group-item">
                        <i className="fa fa-paper-plane font-18 align-middle me-2"></i>
                        Sent
                      </Link>
                      <Link to="/email-trash" className="list-group-item">
                        <i className="fa fa-trash font-18 align-middle me-2"></i>
                        Trash
                      </Link>
                    </div>
                  </div>
                </div>
                
                <div className="col-xl-9 col-lg-8">
                  <div className="email-right-box ms-0 ms-sm-4 ms-sm-0">
                    <div className="compose-content">
                      <form onSubmit={handleSubmit}>
                        <div className="form-group mb-3">
                          <label className="text-label">To *</label>
                          <select
                            name="to"
                            value={formData.to}
                            onChange={handleInputChange}
                            className="form-control"
                            required
                            disabled={loading}
                          >
                            <option value="">Select recipient...</option>
                            {users.map(user => (
                              <option key={user._id} value={user._id}>
                                {user.firstName} {user.lastName} ({user.email})
                              </option>
                            ))}
                          </select>
                        </div>
                        
                        <div className="form-group mb-3">
                          <label className="text-label">Subject *</label>
                          <input
                            type="text"
                            name="subject"
                            value={formData.subject}
                            onChange={handleInputChange}
                            className="form-control"
                            placeholder="Enter subject..."
                            required
                          />
                        </div>
                        
                        <div className="form-group mb-3">
                          <label className="text-label">Priority</label>
                          <select
                            name="priority"
                            value={formData.priority}
                            onChange={handleInputChange}
                            className="form-control"
                          >
                            <option value="LOW">Low</option>
                            <option value="NORMAL">Normal</option>
                            <option value="HIGH">High</option>
                            <option value="URGENT">Urgent</option>
                          </select>
                        </div>

                        <div className="form-group mb-4">
                          <label className="text-label">Message *</label>
                          <textarea
                            name="body"
                            value={formData.body}
                            onChange={handleInputChange}
                            className="form-control"
                            rows="10"
                            placeholder="Write your message..."
                            required
                          />
                        </div>

                        {/* File Upload Component */}
                        <div className="form-group mb-4">
                          <label className="text-label">Attachments</label>
                          <DropFile />
                        </div>

                        <div className="text-start mb-4 mail-tools">
                          <button
                            type="submit"
                            className="btn btn-primary me-2"
                            disabled={sending}
                          >
                            {sending ? (
                              <>
                                <i className="fa fa-spinner fa-spin me-2"></i>
                                Sending...
                              </>
                            ) : (
                              <>
                                <i className="fa fa-paper-plane me-2"></i>
                                Send
                              </>
                            )}
                          </button>
                          
                          <button
                            type="button"
                            onClick={handleSaveDraft}
                            className="btn btn-secondary me-2"
                          >
                            <i className="fa fa-save me-2"></i>
                            Save Draft
                          </button>
                          
                          <button
                            type="button"
                            onClick={loadDraft}
                            className="btn btn-info me-2"
                          >
                            <i className="fa fa-folder-open me-2"></i>
                            Load Draft
                          </button>
                          
                          <Link to="/email-inbox" className="btn btn-light">
                            <i className="fa fa-times me-2"></i>
                            Cancel
                          </Link>
                        </div>
                      </form>
                    </div>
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

export default ComposeEmail;
