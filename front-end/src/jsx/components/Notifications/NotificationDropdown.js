import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import PerfectScrollbar from 'react-perfect-scrollbar';
import { getUserNotifications, getUnreadCount, markAsRead } from '../../../services/NotificationService';
import playNotificationSound from '../../../sounds/notification';
import '../../../css/notification.css';

// Default avatar for notifications without a specific image
import defaultAvatar from '../../../images/avatar/1.jpg';

const NotificationDropdown = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const notificationRef = useRef(null);
  const navigate = useNavigate();
  
  // Load notifications when dropdown is opened
  useEffect(() => {
    if (show) {
      fetchNotifications();
    }
  }, [show]);
  
  // Socket.IO connection for real-time notifications
  useEffect(() => {
    const token = localStorage.getItem('userDetails');
    if (!token) return;

    const tokenData = JSON.parse(token);
    const io = require('socket.io-client');
    
    const socket = io('http://localhost:5000', {
      auth: {
        token: tokenData.token
      }
    });

    socket.on('connect', () => {
      console.log('🔗 Connected to notification socket');
    });

    socket.on('notification', (notification) => {
      console.log('🔔 Real-time notification received:', notification);
      // Ignore email notifications in bell (handled by mail dropdown)
      if (notification?.actionUrl?.startsWith('/email-inbox')) {
        return;
      }
      // Update unread count
      setUnreadCount(prev => prev + 1);
      // Auto-open dropdown and fetch latest notifications
      setShow(true);
      fetchNotifications();
      // Play notification sound
      setTimeout(() => {
        playNotificationSound();
      }, 300);
    });

    socket.on('disconnect', () => {
      console.log('🔌 Disconnected from notification socket');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Auto-open dropdown on initial load if there are unread notifications
  useEffect(() => {
    const initialCheck = async () => {
      const count = await fetchUnreadCount();
      if (count > 0) {
        setShow(true);
        fetchNotifications();
      }
    };
    
    initialCheck();
  }, []);

  // Fetch unread count periodically and auto-open dropdown when new notifications arrive
  useEffect(() => {
    let prevCount = 0;
    let isFirstLoad = true;
    
    const checkAndFetchNotifications = async () => {
      try {
        console.log('Checking for new notifications...');
        // Fetch unread notifications and subtract email-type
        const unreadResp = await getUserNotifications(1, 10, true);
        const unreadList = unreadResp.data.data.notifications || [];
        const nonEmailUnread = unreadList.filter(n => !(n?.actionUrl?.startsWith('/email-inbox')));
        const currentCount = nonEmailUnread.length;
        console.log(`Notification count (non-email): ${currentCount} (previous: ${prevCount})`);
        setUnreadCount(currentCount);
        
        // Don't play sound on first load
        if (!isFirstLoad) {
          // If count increased, we have new notifications
          if (currentCount > prevCount) {
            console.log('🔔 New notifications detected!');
            setShow(true);  // Auto-open the dropdown
            fetchNotifications();
            
            // Play notification sound - with a slight delay to ensure DOM is updated
            setTimeout(() => {
              console.log('🔊 Triggering notification sound...');
              playNotificationSound();
            }, 300);
          }
        }
        
        // No longer first load
        isFirstLoad = false;
        
        // Update previous count for next comparison
        prevCount = currentCount;
      } catch (error) {
        console.error('Error fetching unread count:', error);
      }
    };
    
    // Initial fetch
    checkAndFetchNotifications();
    
    // Set up polling for notification updates every 30 seconds
    const interval = setInterval(() => {
      checkAndFetchNotifications();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShow(false);
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const fetchUnreadCount = async () => {
    try {
      const response = await getUnreadCount();
      setUnreadCount(response.data.data.unreadCount);
      return response.data.data.unreadCount;
    } catch (error) {
      console.error('Error fetching unread count:', error);
      return 0;
    }
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await getUserNotifications(1, 10);
      const all = response.data.data.notifications || [];
      // Exclude email notifications from bell
      const filtered = all.filter(n => !(n?.actionUrl?.startsWith('/email-inbox')));
      setNotifications(filtered);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.isRead) {
        await markAsRead(notification._id);
        
        // Update unread count
        setUnreadCount((prev) => Math.max(0, prev - 1));
        
        // Update notification in the list
        setNotifications(notifications.map(n => 
          n._id === notification._id ? { ...n, isRead: true } : n
        ));
      }
      
      // Close dropdown
      setShow(false);
      
      // Handle different types of notification navigation
      if (notification.actionUrl) {
        if (notification.actionUrl.startsWith('/chat/')) {
          // Parse the URL that may contain both conversation ID and message ID
          const urlParts = notification.actionUrl.split('/chat/')[1].split('/');
          
          // The first part is always the conversation ID
          const conversationId = urlParts[0];
          
          // Get message ID from URL or from the related entity
          let messageId = null;
          if (urlParts.length > 1 && urlParts[1]) {
            messageId = urlParts[1];
          } else if (notification.relatedEntityId && notification.relatedEntityType === 'Message') {
            messageId = notification.relatedEntityId;
          }
          
          // Create a state object to pass to the chat page
          const navigationState = {
            selectedConversationId: conversationId,
            highlightMessageId: messageId,
            fromNotification: true,
            timestamp: new Date().getTime() // To ensure state change is detected
          };
          
          // Use React Router's navigate function to keep application state
          navigate('/chat', { state: navigationState });
        } else if (notification.actionUrl.startsWith('/project-details/')) {
          // Handle project details navigation with section
          const url = new URL(notification.actionUrl, window.location.origin);
          const section = url.searchParams.get('section');
          
          // Navigate to project details with section state
          navigate(notification.actionUrl, { 
            state: { 
              activeSection: section,
              fromNotification: true,
              timestamp: new Date().getTime()
            }
          });
        } else {
          // Default navigation for other URLs
          navigate(notification.actionUrl);
        }
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Function to format notification time
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffTime / (1000 * 60));
    
    if (diffDays > 0) {
      return `${diffDays}d ago`;
    } else if (diffHours > 0) {
      return `${diffHours}h ago`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes}m ago`;
    } else {
      return 'Just now';
    }
  };

  // Get notification icon based on type
  const getNotificationIcon = (type) => {
    switch(type) {
      case 'MESSAGE_RECEIVED':
        return <div className="media me-2 media-info">MSG</div>;
      case 'PROJECT_INVITATION':
        return <div className="media me-2 media-success">
          <i className="fa fa-project-diagram" />
        </div>;
      case 'PROJECT_ASSIGNED':
        return <div className="media me-2 media-success">PRJ</div>;
      case 'TASK_ASSIGNED':
        return <div className="media me-2 media-primary">
          <i className="fa fa-tasks" />
        </div>;
      case 'MEETING_REMINDER':
        return <div className="media me-2 media-warning">MTG</div>;
      case 'MEETING_INVITE':
        return <div className="media me-2 media-warning">
          <i className="fa fa-calendar-plus" />
        </div>;
      case 'SYSTEM_ALERT':
        return <div className="media me-2 media-danger">SYS</div>;
      default:
        return <div className="media me-2 media-primary">
          <i className="fa fa-bell" />
        </div>;
    }
  };

  // Format notification date
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return `${date.getDate()} ${date.toLocaleString('default', { month: 'long' })} ${date.getFullYear()} - ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')} ${date.getHours() >= 12 ? 'PM' : 'AM'}`;
  };



  return (
    <Dropdown
      as="li"
      className="nav-item dropdown notification_dropdown"
      ref={notificationRef}
    >
      <Dropdown.Toggle 
        className="nav-link i-false c-pointer" 
        variant="" 
        as="a"
        onClick={() => setShow(!show)}
      >
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M23.3333 19.8333H23.1187C23.2568 19.4597 23.3295 19.065 23.3333 18.6666V12.8333C23.3294 10.7663 22.6402 8.75902 21.3735 7.12565C20.1068 5.49228 18.3343 4.32508 16.3333 3.80679V3.49996C16.3333 2.88112 16.0875 2.28763 15.6499 1.85004C15.2123 1.41246 14.6188 1.16663 14 1.16663C13.3812 1.16663 12.7877 1.41246 12.3501 1.85004C11.9125 2.28763 11.6667 2.88112 11.6667 3.49996V3.80679C9.66574 4.32508 7.89317 5.49228 6.6265 7.12565C5.35983 8.75902 4.67058 10.7663 4.66667 12.8333V18.6666C4.67053 19.065 4.74316 19.4597 4.88133 19.8333H4.66667C4.35725 19.8333 4.0605 19.9562 3.84171 20.175C3.62292 20.3938 3.5 20.6905 3.5 21C3.5 21.3094 3.62292 21.6061 3.84171 21.8249C4.0605 22.0437 4.35725 22.1666 4.66667 22.1666H23.3333C23.6428 22.1666 23.9395 22.0437 24.1583 21.8249C24.3771 21.6061 24.5 21.3094 24.5 21C24.5 20.6905 24.3771 20.3938 24.1583 20.175C23.9395 19.9562 23.6428 19.8333 23.3333 19.8333Z" fill="#717579"/>
          <path d="M9.98192 24.5C10.3863 25.2088 10.971 25.7981 11.6766 26.2079C12.3823 26.6178 13.1839 26.8337 13.9999 26.8337C14.816 26.8337 15.6175 26.6178 16.3232 26.2079C17.0288 25.7981 17.6135 25.2088 18.0179 24.5H9.98192Z" fill="#717579"/>
        </svg>
        {unreadCount > 0 && (
          <span className="badge light text-white bg-blue rounded-circle">{unreadCount}</span>
        )}
      </Dropdown.Toggle>
      
      <Dropdown.Menu 
        align="right" 
        className="mt-2 dropdown-menu dropdown-menu-end"
        show={show}
      >
        <PerfectScrollbar className="widget-media dlab-scroll p-3 height380">
          <h5 className="notification-heading mb-3">Notifications</h5>
          
          {loading ? (
            <div className="text-center p-2">
              <div className="spinner-border spinner-border-sm text-primary" role="status">
                <span className="sr-only">Loading...</span>
              </div>
              <p className="mb-0 mt-2">Loading notifications...</p>
            </div>
          ) : notifications && notifications.length > 0 ? (
            <ul className="timeline">
              {notifications.map((notification) => (
                <li key={notification._id}>
                  <Link 
                    to={notification.actionUrl || '#'}
                    onClick={(e) => {
                      if (!notification.actionUrl) {
                        e.preventDefault();
                      }
                      handleNotificationClick(notification);
                    }}
                  >
                    <div className={`timeline-panel ${!notification.isRead ? 'unread' : ''}`}>
                      {notification.sender && notification.sender.avatar ? (
                        <div className="media me-2">
                          <img alt="avatar" width={50} src={notification.sender.avatar} />
                        </div>
                      ) : (
                        getNotificationIcon(notification.type)
                      )}
                      <div className="media-body">
                        <h6 className="mb-1">{notification.title}</h6>
                        <p className="mb-1">{notification.message}</p>
                        <small className="d-block">
                          {formatDate(notification.createdAt)}
                        </small>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-4">
              <i className="fa fa-bell-slash fa-3x text-light mb-3"></i>
              <p>No notifications yet</p>
            </div>
          )}
        </PerfectScrollbar>
        <Link className="all-notification" to="/notifications">
          See all notifications <i className="ti-arrow-right" />
        </Link>
      </Dropdown.Menu>
    </Dropdown>
  );
};

export default NotificationDropdown;
