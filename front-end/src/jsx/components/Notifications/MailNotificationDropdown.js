import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import PerfectScrollbar from 'react-perfect-scrollbar';
import { getUserNotifications, markAsRead } from '../../../services/NotificationService';
import playNotificationSound from '../../../sounds/notification';
import defaultAvatar from '../../../images/avatar/1.jpg';

const MailNotificationDropdown = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const isEmailNotification = (n) => {
    // Check for EMAIL_RECEIVED type or email-related action URLs
    return n?.type === 'EMAIL_RECEIVED' || 
           (n?.actionUrl && (n.actionUrl.startsWith('/email-inbox')));
  };

  // Load notifications when dropdown is opened
  useEffect(() => {
    if (show) fetchNotifications();
  }, [show]);

  // Socket.IO connection for real-time notifications (email only)
  useEffect(() => {
    const token = localStorage.getItem('userDetails');
    if (!token) return;
    const tokenData = JSON.parse(token);
    const io = require('socket.io-client');
    const socket = io('http://localhost:5000', { auth: { token: tokenData.token } });

    socket.on('notification', (notification) => {
      if (!isEmailNotification(notification)) return; // only emails here
      setUnreadCount((c) => c + 1);
      setShow(true);
      fetchNotifications();
      setTimeout(() => playNotificationSound(), 300);
    });

    return () => socket.disconnect();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShow(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const resp = await getUserNotifications(1, 10, true); // get unread to compute badge
      const unreadOnly = (resp?.data?.data?.notifications || []).filter(isEmailNotification);
      setUnreadCount(unreadOnly.length);

      const allResp = await getUserNotifications(1, 10, false);
      const all = (allResp?.data?.data?.notifications || []).filter(isEmailNotification);
      setNotifications(all);
    } catch (err) {
      console.error('Mail notifications fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClick = async (n) => {
    try {
      if (!n.isRead) {
        await markAsRead(n._id);
        setUnreadCount((c) => Math.max(0, c - 1));
        setNotifications((prev) => prev.map(x => x._id === n._id ? { ...x, isRead: true } : x));
      }
      setShow(false);
      // Prefer navigating to a specific email if we have an ID
      let emailId = null;
      try {
        if (n?.actionUrl) {
          const url = new URL(n.actionUrl, window.location.origin);
          emailId = url.searchParams.get('emailId');
        }
      } catch {}
      if (!emailId && n?.relatedEntityId) {
        emailId = n.relatedEntityId;
      }
      if (emailId) {
        navigate(`/email-read/${emailId}`, { state: { fromNotification: true, timestamp: Date.now() } });
      } else {
        // Fallback to inbox
        navigate('/email-inbox', { state: { fromNotification: true, timestamp: Date.now() } });
      }
    } catch (err) {
      console.error('Mail notification click error:', err);
    }
  };

  return (
    <Dropdown as="li" className="nav-item dropdown notification_dropdown" ref={dropdownRef}>
      <Dropdown.Toggle
        variant=""
        as="a"
        className="nav-link ai-icon i-false c-pointer"
        onClick={() => setShow(!show)}
      >
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M22.1666 5.83331H20.9999V3.49998C20.9999 3.19056 20.877 2.89381 20.6582 2.67502C20.4394 2.45623 20.1427 2.33331 19.8333 2.33331C19.5238 2.33331 19.2271 2.45623 19.0083 2.67502C18.7895 2.89381 18.6666 3.19056 18.6666 3.49998V5.83331H9.33325V3.49998C9.33325 3.19056 9.21034 2.89381 8.99154 2.67502C8.77275 2.45623 8.47601 2.33331 8.16659 2.33331C7.85717 2.33331 7.56042 2.45623 7.34163 2.67502C7.12284 2.89381 6.99992 3.19056 6.99992 3.49998V5.83331H5.83325C4.90499 5.83331 4.01476 6.20236 3.35838 6.85844C2.702 7.51482 2.33325 8.40506 2.33325 9.33331V10.5H25.6666V9.33331C25.6666 8.40506 25.2978 7.51482 24.6415 6.85844C23.9851 6.20236 23.0948 5.83331 22.1666 5.83331Z" fill="#717579"/>
          <path d="M2.33325 22.1666C2.33325 23.0949 2.702 23.9851 3.35838 24.6415C4.01476 25.2979 4.90499 25.6666 5.83325 25.6666H22.1666C23.0948 25.6666 23.9851 25.2979 24.6415 24.6415C25.2978 23.9851 25.6666 23.0949 25.6666 22.1666V12.8333H2.33325V22.1666Z" fill="#717579"/>
        </svg>
        {unreadCount > 0 && (
          <span className="badge light text-white bg-primary rounded-circle">{unreadCount}</span>
        )}
      </Dropdown.Toggle>

      <Dropdown.Menu align="right" className="mt-2 dropdown-menu dropdown-menu-end" show={show}>
        <PerfectScrollbar className="widget-media dlab-scroll p-3 height380">
          <h5 className="notification-heading mb-3">Emails</h5>
          {loading ? (
            <div className="text-center p-2">
              <div className="spinner-border spinner-border-sm text-primary" role="status">
                <span className="sr-only">Loading...</span>
              </div>
              <p className="mb-0 mt-2">Loading emails...</p>
            </div>
          ) : notifications && notifications.length > 0 ? (
            <ul className="timeline">
              {notifications.map((n) => (
                <li key={n._id}>
                  <Link to={n.actionUrl || '#'} onClick={(e) => { e.preventDefault(); handleClick(n); }}>
                    <div className={`timeline-panel ${!n.isRead ? 'unread' : ''}`}>
                      {n.sender && n.sender.avatar ? (
                        <div className="media me-2">
                          <img alt="avatar" width={50} src={n.sender.avatar} onError={(e) => { e.target.src = defaultAvatar; e.target.onerror = null; }} />
                        </div>
                      ) : (
                        <div className="media me-2 media-primary"><i className="fa fa-envelope" /></div>
                      )}
                      <div className="media-body">
                        <h6 className="mb-1">{n.title || 'New Email'}</h6>
                        <p className="mb-1">{n.message}</p>
                        <small className="d-block">{new Date(n.createdAt).toLocaleString()}</small>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-4">
              <i className="fa fa-envelope-open fa-3x text-light mb-3"></i>
              <p>No email notifications</p>
            </div>
          )}
        </PerfectScrollbar>
        <Link className="all-notification" to="/email-inbox" onClick={() => setShow(false)}>
          Open Inbox <i className="ti-arrow-right" />
        </Link>
      </Dropdown.Menu>
    </Dropdown>
  );
};

export default MailNotificationDropdown;
