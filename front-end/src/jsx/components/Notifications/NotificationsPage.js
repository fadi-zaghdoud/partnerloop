import React, { useState, useEffect } from 'react';
import { Card, Button, Badge, Pagination } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { getUserNotifications, markAsRead, markAllAsRead, deleteNotification } from '../../../services/NotificationService';
import axiosInstance from '../../../services/AxiosInstance';
import PageTitle from '../../layouts/PageTitle';
import '../../../css/notification-page.css';

const NotificationsPage = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0
  });

  useEffect(() => {
    fetchNotifications(page);
  }, [page]);

  const fetchNotifications = async (pageNum) => {
    try {
      setLoading(true);
      const response = await getUserNotifications(pageNum, 20);
      setNotifications(response.data.data.notifications);
      setPagination(response.data.data.pagination);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      await markAsRead(notificationId);
      setNotifications(notifications.map(n => 
        n._id === notificationId ? { ...n, isRead: true } : n
      ));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const handleDeleteNotification = async (notificationId) => {
    try {
      await deleteNotification(notificationId);
      setNotifications(notifications.filter(n => n._id !== notificationId));
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'MESSAGE_RECEIVED':
        return <i className="fa fa-envelope text-primary"></i>;
      case 'PROJECT_ASSIGNED':
        return <i className="fa fa-tasks text-success"></i>;
      case 'MEETING_REMINDER':
        return <i className="fa fa-calendar text-warning"></i>;
      case 'SYSTEM_ALERT':
        return <i className="fa fa-exclamation-circle text-danger"></i>;
      default:
        return <i className="fa fa-bell text-info"></i>;
    }
  };

  return (
    <>
      <PageTitle activeMenu="Notifications" motherMenu="App" />
      
      <div className="row">
        <div className="col-xl-12">
          <div className="d-flex mb-3 justify-content-between">
            <h4 className="card-title">Notifications</h4>
            {notifications.some(n => !n.isRead) && (
              <Button variant="primary" size="sm" onClick={handleMarkAllAsRead}>
                Mark All as Read
              </Button>
            )}
          </div>
          
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status">
                <span className="sr-only">Loading...</span>
              </div>
            </div>
          ) : notifications.length > 0 ? (
            <>
              <div className="notification-scroll-container" style={{
                maxHeight: "calc(100vh - 240px)",
                overflowY: "auto",
                paddingRight: "5px"
              }}>
                {notifications.map(notification => (
                  <Card key={notification._id} className={`mb-2 ${!notification.isRead ? 'border-left-primary notification-unread' : ''}`}>
                    <Card.Body className="py-2 px-3">
                      <div className="d-flex align-items-center">
                        <div className="notification-icon me-2">
                          {getNotificationIcon(notification.type)}
                        </div>
                        <div className="flex-grow-1">
                          <div className="d-flex justify-content-between align-items-center">
                            <h6 className="mb-0">{notification.title}</h6>
                            <div>
                              {!notification.isRead && (
                                <Badge bg="primary" className="me-1 badge-sm">New</Badge>
                              )}
                              <small className="text-muted">{formatTime(notification.createdAt)}</small>
                            </div>
                          </div>
                          <p className="mb-0 small">{notification.message}</p>
                        </div>
                      </div>
                      <div className="d-flex justify-content-end mt-2">
                        {!notification.isRead && (
                          <Button 
                            variant="outline-primary" 
                            size="sm" 
                            className="me-1 py-0 px-2"
                            onClick={() => handleMarkAsRead(notification._id)}
                          >
                            Read
                          </Button>
                        )}
                        {notification.actionUrl && (
                          <Button 
                            variant="outline-info" 
                            size="sm"
                            className="me-1 py-0 px-2"
                            onClick={async (e) => {
                              e.preventDefault();
                              // Handle different types of notifications
                              if (notification.actionUrl && notification.actionUrl.startsWith('/chat/')) {
                                // Handle chat notifications
                                const urlParts = notification.actionUrl.split('/chat/')[1].split('/');
                                const conversationId = urlParts[0];
                                let messageId = urlParts.length > 1 ? urlParts[1] : notification.relatedEntityId;
                                
                                navigate('/chat', {
                                  state: {
                                    selectedConversationId: conversationId,
                                    highlightMessageId: messageId,
                                    fromNotification: true,
                                    timestamp: new Date().getTime()
                                  }
                                });
                              } else if (notification.relatedEntityType === 'Project' && notification.relatedEntityId) {
                                try {
                                  // Handle project notifications
                                  const projectResponse = await axiosInstance.get(`/projects/${notification.relatedEntityId}`);
                                  const projectTitle = encodeURIComponent(projectResponse.data.title);
                                  navigate(`/project-details/${projectTitle}`);
                                } catch (error) {
                                  console.error('Error fetching project details:', error);
                                }
                              } else if (notification.actionUrl) {
                                // For other URLs with actionUrl, use React Router navigation
                                navigate(notification.actionUrl);
                              }
                            }}
                          >
                            View
                          </Button>
                        )}
                        <Button 
                          variant="outline-danger" 
                          size="sm"
                          className="py-0 px-2"
                          onClick={() => handleDeleteNotification(notification._id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </Card.Body>
                  </Card>
                ))}
              </div>
              
              {pagination.totalPages > 1 && (
                <div className="d-flex justify-content-center mt-3">
                  <Pagination size="sm">
                    <Pagination.First
                      disabled={page === 1}
                      onClick={() => setPage(1)}
                    />
                    <Pagination.Prev
                      disabled={page === 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                    />
                    
                    {[...Array(pagination.totalPages)].map((_, idx) => {
                      const pageNum = idx + 1;
                      // Show current page, and 1 page before and after
                      if (
                        pageNum === 1 ||
                        pageNum === pagination.totalPages ||
                        Math.abs(pageNum - page) <= 1
                      ) {
                        return (
                          <Pagination.Item
                            key={pageNum}
                            active={pageNum === page}
                            onClick={() => setPage(pageNum)}
                          >
                            {pageNum}
                          </Pagination.Item>
                        );
                      } else if (
                        pageNum === 2 && page > 3 ||
                        pageNum === pagination.totalPages - 1 && page < pagination.totalPages - 2
                      ) {
                        return <Pagination.Ellipsis key={pageNum} />;
                      }
                      return null;
                    })}
                    
                    <Pagination.Next
                      disabled={page === pagination.totalPages}
                      onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                    />
                    <Pagination.Last
                      disabled={page === pagination.totalPages}
                      onClick={() => setPage(pagination.totalPages)}
                    />
                  </Pagination>
                </div>
              )}
            </>
          ) : (
            <Card>
              <Card.Body className="text-center py-4">
                <i className="fa fa-bell fa-3x text-muted mb-2"></i>
                <h4>No notifications found</h4>
                <p className="text-muted">You don't have any notifications at the moment.</p>
              </Card.Body>
            </Card>
          )}
        </div>
      </div>
    </>
  );
};

export default NotificationsPage;
