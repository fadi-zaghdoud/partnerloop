import React, { useState, useEffect, useRef } from 'react';
import {
  getConversationMessages,
  sendMessage,
  markMessagesAsRead,
  deleteMessage,
} from '../../../services/ChatService';
import { getCurrentUser } from '../../../services/UserService';
import swal from 'sweetalert';
import VoiceMessage from './VoiceMessage';
import VoiceMessageDisplay from './VoiceMessageDisplay';
import MessageReactions from './MessageReactions';
import EmojiPicker from './EmojiPicker';
import defaultAvatar from '../../../images/avatar/1.jpg';
import Highlighter from 'react-highlight-words';
import ConversationSearchPanel from './ConversationSearchPanel';

// BASE URL for your backend server
const BASE_URL = 'http://localhost:5000';

const ChatWindow = ({ selectedConversation, onMessageSent, highlightMessageId, fromNotification }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showVoiceComponent, setShowVoiceComponent] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fullscreenMedia, setFullscreenMedia] = useState(null);
  const [messageSummaries, setMessageSummaries] = useState({});
  const [summarizingMsgId, setSummarizingMsgId] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchPanelOpen, setIsSearchPanelOpen] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState(highlightMessageId || null);
  const [replyTo, setReplyTo] = useState(null);

  // Normalize single message object
  const normalizeMessage = (msg) => {
    if (msg.sender && typeof msg.sender === 'string') {
      msg.sender = { _id: msg.sender };
    }

    if (!Array.isArray(msg.attachments)) {
      msg.attachments = [];
    } else {
      msg.attachments = msg.attachments.map((att) => {
        let fullUrl = att.url;
        if (fullUrl && !fullUrl.startsWith('http')) {
          fullUrl = BASE_URL + (fullUrl.startsWith('/') ? '' : '/') + fullUrl;
        }

        let mimetype = att.mimetype;
        let filename = att.filename;
        if (!filename && fullUrl && typeof fullUrl === 'string') {
          filename = fullUrl.split('/').pop();
        } else if (!filename) {
          filename = 'unknown';
        }

        if (!mimetype) {
          const ext = filename.split('.').pop().toLowerCase();
          if (ext === 'pdf') mimetype = 'application/pdf';
          else if (['doc', 'docx'].includes(ext)) mimetype = `application/${ext === 'doc' ? 'msword' : 'vnd.openxmlformats-officedocument.wordprocessingml.document'}`;
          else if (['xls', 'xlsx'].includes(ext)) mimetype = `application/${ext === 'xls' ? 'vnd.ms-excel' : 'vnd.openxmlformats-officedocument.spreadsheetml.sheet'}`;
          else if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) mimetype = `image/${ext}`;
          else if (['mp4', 'webm'].includes(ext)) mimetype = `video/${ext}`;
          else mimetype = 'application/octet-stream';
        }

        return {
          ...att,
          url: fullUrl,
          mimetype,
          filename,
        };
      });
    }

    return msg;
  };

  useEffect(() => {
    if (selectedConversation) {
      fetchMessages();
      fetchCurrentUser();
    }
  }, [selectedConversation]);

  // Track if we're sending a message (to control auto-scrolling)
  const [justSentMessage, setJustSentMessage] = useState(false);
  
  // Track if we're in the process of sending a message
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  
  // Handle message highlighting from notification
  useEffect(() => {
    // Skip if we're in the middle of sending a message - this is the key fix
    if (isSendingMessage || messages.length === 0) {
      return;
    }
    
    // If we just sent a message, clear all highlighting state and force scroll to bottom
    if (justSentMessage) {
      setHighlightedMsgId(null);
      localStorage.removeItem('highlightMessageId');
      window.suppressAutoScroll = false;
      
      // Force scroll to bottom when a message is sent, regardless of scroll position
      setTimeout(() => {
        scrollToBottom(true); // Force parameter = true
      }, 50);
      return;
    }
    
    // Track whether we need to perform auto-scrolling
    let shouldAutoScroll = false;
    
    // Priority 1: Use the highlightMessageId prop if provided
    let messageToHighlight = highlightMessageId;
    
    // Priority 2: Check localStorage for backward compatibility
    if (!messageToHighlight) {
      const storedMsgId = localStorage.getItem('highlightMessageId');
      if (storedMsgId) {
        messageToHighlight = storedMsgId;
        // Remove from localStorage once used
        localStorage.removeItem('highlightMessageId');
      }
    }
    
    if (messageToHighlight && !justSentMessage) {
      // Only highlight messages if we haven't just sent a message
      console.log('Found message to highlight:', messageToHighlight);
      setHighlightedMsgId(messageToHighlight);
      
      // We'll handle scrolling manually, don't auto-scroll elsewhere
      shouldAutoScroll = false;
      
      // Scroll to the specific message with a delay to ensure DOM is ready
      setTimeout(() => {
        const msgElement = document.getElementById(`msg-${messageToHighlight}`);
        if (msgElement) {
          // Prevent any other scrolling operations by setting this flag
          window.suppressAutoScroll = true;
          
          console.log('Scrolling to message:', messageToHighlight);
          msgElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          msgElement.classList.add('highlighted-message');
          
          // Add a stronger highlight for messages coming from notifications
          if (fromNotification) {
            msgElement.classList.add('from-notification');
          }
          
          // Remove highlight after a few seconds
          setTimeout(() => {
            msgElement.classList.remove('highlighted-message');
            if (fromNotification) {
              msgElement.classList.remove('from-notification');
            }
            // Release the scroll lock after animation completes
            setTimeout(() => {
              window.suppressAutoScroll = false;
            }, 100);
          }, 4000);
        } else {
          console.log('Message element not found for:', messageToHighlight);
          // Release the scroll lock if we couldn't find the message
          window.suppressAutoScroll = false;
        }
      }, 500);
    } else if (justSentMessage) {
      // When a message was just sent, always prioritize scrolling to bottom
      shouldAutoScroll = true;
      // Reset the flag after use
      setJustSentMessage(false);
      // Clear any highlighted message to prevent conflict
      if (highlightedMsgId) {
        setHighlightedMsgId(null);
      }
    } else if (messages.length > 0 && !fromNotification) {
      // Only auto-scroll on initial load, not for notifications or highlights
      const firstLoad = messages.length > 0 && !document.querySelector('.messages-list');
      if (firstLoad) {
        shouldAutoScroll = true;
      }
    }
    
    // Only perform auto-scroll if needed and no message is being highlighted
    // If we just sent a message, force scroll regardless of other conditions
    if (justSentMessage) {
      // Always scroll to bottom for just sent messages with force=true
      // This will ensure scrolling happens regardless of user's position
      scrollToBottom(true);
      
      // Schedule another forced scroll after a short delay to handle any race conditions
      // This ensures the scroll happens after all DOM updates
      setTimeout(() => {
        if (messagesEndRef.current) {
          const messagesArea = document.querySelector('.messages-area');
          if (messagesArea) {
            messagesArea.scrollTop = messagesArea.scrollHeight;
          }
        }
      }, 200);
    } else if (shouldAutoScroll && !messageToHighlight && !window.suppressAutoScroll) {
      scrollToBottom(false); // Normal scroll for other cases
    }
  }, [messages, highlightMessageId, fromNotification, isSendingMessage, justSentMessage, highlightedMsgId]);

  const fetchCurrentUser = async () => {
    try {
      const response = await getCurrentUser();
      setCurrentUser(response.data.user);
    } catch (error) {
      console.error('Error fetching current user:', error);
    }
  };

  const fetchMessages = async () => {
    if (!selectedConversation) return;
    try {
      setLoading(true);
      const response = await getConversationMessages(selectedConversation._id);
      const hydratedMessages = (response.data.messages || []).map(normalizeMessage);
      setMessages(hydratedMessages);
      await markMessagesAsRead(selectedConversation._id);
    } catch (error) {
      console.error('Error fetching messages:', error);
      swal('Error', 'Failed to load messages', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to render a reply preview (above input or in chat)
  const renderReplyPreview = (msg) => {
    if (!msg) return null;
    return (
      <div style={{
        background: '#f4f6fa',
        borderLeft: '4px solid #28a745',
        padding: '8px 12px',
        marginBottom: 6,
        borderRadius: 6,
        fontSize: 14,
        color: '#333',
        maxWidth: 400,
        position: 'relative',
      }}>
        <div style={{ fontWeight: 600, color: '#218838', marginBottom: 2 }}>
          {msg.sender ? `${msg.sender.firstName || ''} ${msg.sender.lastName || ''}` : 'User'}
        </div>
        <div style={{ fontStyle: 'italic', color: '#555' }}>
          {msg.type === 'TEXT' && msg.content}
          {msg.type === 'VOICE' && '[Voice message]'}
          {msg.type === 'FILE' && '[File]'}
        </div>
      </div>
    );
  };

  // Helper to scroll both the reply and original message into view and highlight them
  const scrollReplyContext = (replyMsg, originalMsgId) => {
    // Don't scroll if we should be highlighting a specific message
    if (highlightedMsgId) {
      return;
    }
    
    setTimeout(() => {
      const replyEl = document.getElementById(`msg-${replyMsg._id}`);
      const origEl = document.getElementById(`msg-${originalMsgId}`);
      if (origEl) {
        origEl.classList.add('highlighted-message');
        setTimeout(() => origEl.classList.remove('highlighted-message'), 2000);
      }
      if (replyEl) {
        // Only scroll if not in a highlight operation
        if (!isSendingMessage && !highlightedMsgId) {
          replyEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        replyEl.classList.add('highlighted-message');
        setTimeout(() => replyEl.classList.remove('highlighted-message'), 2000);
      }
    }, 200);
  };

  // When sending a message, include replyTo if set
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation) return;
    try {
      // Set both sending flags
      setSending(true);
      setIsSendingMessage(true);
      
      // Clear any highlighted message ID and notification flag before sending
      setHighlightedMsgId(null);
      // Clear any stored highlight message ID in localStorage to prevent future highlighting
      localStorage.removeItem('highlightMessageId');
      // Force disable the auto-scroll suppression
      window.suppressAutoScroll = false;
      
      const response = await sendMessage(selectedConversation._id, {
        content: newMessage.trim(),
        type: 'TEXT',
        replyTo: replyTo ? replyTo._id : undefined,
      });
      const newMsg = normalizeMessage(response.data.message);
      
      // Update messages array with new message
      setMessages((prev) => {
        // Set flag that we've just sent a message (for scrolling control)
        setJustSentMessage(true);
        return [...prev, newMsg];
      });
      
      // Force immediate scroll to bottom after sending a message
      setTimeout(() => {
        // Forcefully scroll to the bottom using direct DOM manipulation for reliability
        const messagesArea = document.querySelector('.messages-area');
        if (messagesArea) {
          messagesArea.scrollTop = messagesArea.scrollHeight;
          console.log('Forced scroll to bottom after sending message');
        }
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
        }
      }, 10);
      
      setNewMessage('');
      
      if (replyTo) scrollReplyContext(newMsg, replyTo._id);
      setReplyTo(null);
      if (onMessageSent) onMessageSent(newMsg);
    } catch (error) {
      console.error('Error sending message:', error);
      swal('Error', 'Failed to send message', 'error');
    } finally {
      setSending(false);
      // Add a slight delay before allowing highlight behavior again
      setTimeout(() => {
        setIsSendingMessage(false);
      }, 500);
    }
  };

  // When sending a voice message, include replyTo if set
  const handleSendVoiceMessage = async (voiceMessageData) => {
    if (!selectedConversation) return;
    try {
      // Set both sending flags
      setSending(true);
      setIsSendingMessage(true);
      
      // Clear any highlighted message ID and notification flag before sending
      setHighlightedMsgId(null);
      // Clear any stored highlight message ID in localStorage to prevent future highlighting
      localStorage.removeItem('highlightMessageId');
      // Force disable the auto-scroll suppression
      window.suppressAutoScroll = false;
      
      const response = await sendMessage(selectedConversation._id, {
        ...voiceMessageData,
        replyTo: replyTo ? replyTo._id : undefined,
      });
      const newMsg = normalizeMessage(response.data.message);
      
      // Update messages array with new message
      setMessages((prev) => {
        // Set flag that we've just sent a message (for scrolling control)
        setJustSentMessage(true);
        return [...prev, newMsg];
      });
      
      // Force immediate scroll to bottom after sending a voice message
      setTimeout(() => {
        // Forcefully scroll to the bottom using direct DOM manipulation for reliability
        const messagesArea = document.querySelector('.messages-area');
        if (messagesArea) {
          messagesArea.scrollTop = messagesArea.scrollHeight;
          console.log('Forced scroll to bottom after sending voice message');
        }
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
        }
      }, 10);
      
      if (replyTo) scrollReplyContext(newMsg, replyTo._id);
      setReplyTo(null);
      if (onMessageSent) onMessageSent(newMsg);
    } catch (error) {
      console.error('Error sending voice message:', error);
      swal('Error', 'Failed to send voice message', 'error');
    } finally {
      setSending(false);
      // Add a slight delay before allowing highlight behavior again
      setTimeout(() => {
        setIsSendingMessage(false);
      }, 500);
    }
  };

  const triggerFileSelect = () => fileInputRef.current?.click();

  // When sending a file, include replyTo if set
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedConversation || !currentUser) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('conversationId', selectedConversation._id);
    formData.append('senderId', currentUser._id);
    if (replyTo) formData.append('replyTo', replyTo._id);

    setUploadingFile(true);
    try {
      // Set sending message flag to prevent auto-scrolling by the useEffect
      setIsSendingMessage(true);
      
      // Clear any highlighted message ID and notification flag before sending
      setHighlightedMsgId(null);
      // Clear any stored highlight message ID in localStorage to prevent future highlighting
      localStorage.removeItem('highlightMessageId');
      // Force disable the auto-scroll suppression
      window.suppressAutoScroll = false;
      
      const res = await fetch(`${BASE_URL}/api/v1/upload/file`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'File upload failed');

      const uploadedMessage = normalizeMessage(data.data.message);
      
      // Update messages array with new message
      setMessages((prev) => {
        // Set flag that we've just sent a message (for scrolling control)
        setJustSentMessage(true);
        return [...prev, uploadedMessage];
      });
      
      // Force immediate scroll to bottom after sending a file
      setTimeout(() => {
        // Forcefully scroll to the bottom using direct DOM manipulation for reliability
        const messagesArea = document.querySelector('.messages-area');
        if (messagesArea) {
          messagesArea.scrollTop = messagesArea.scrollHeight;
          console.log('Forced scroll to bottom after sending file');
        }
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
        }
      }, 10);
      
      if (replyTo) scrollReplyContext(uploadedMessage, replyTo._id);
      setReplyTo(null);
      if (data.data.summary) {
        setMessageSummaries((prev) => ({
          ...prev,
          [uploadedMessage._id]: data.data.summary,
        }));
      }
      if (onMessageSent) onMessageSent(uploadedMessage);
    } catch (error) {
      console.error('File upload error:', error);
      swal('Error', error.message || 'Failed to upload file', 'error');
    } finally {
      setUploadingFile(false);
      // Add a slight delay before allowing highlight behavior again
      setTimeout(() => {
        setIsSendingMessage(false);
      }, 500);
      e.target.value = null;
    }
  };

  const handleEmojiSelect = (emoji) => {
    setNewMessage((prev) => prev + emoji);
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      const result = await swal({
        title: 'Delete Message',
        text: 'Are you sure you want to delete this message?',
        icon: 'warning',
        buttons: ['Cancel', 'Delete'],
        dangerMode: true,
      });

      if (result) {
        const deleteType = await swal({
          title: 'Delete Type',
          text: 'Choose delete type:',
          buttons: {
            soft: 'Soft Delete',
            hard: 'Hard Delete',
            cancel: 'Cancel',
          },
          dangerMode: true,
        });

        if (deleteType === 'soft' || deleteType === 'hard') {
          const hardDelete = deleteType === 'hard';
          await deleteMessage(messageId, hardDelete);
          setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
          setMessageSummaries((prev) => {
            const { [messageId]: _, ...rest } = prev;
            return rest;
          });
          swal('Success', 'Message deleted', 'success');
        }
      }
    } catch (error) {
      console.error('Error deleting message:', error);
      swal('Error', error.response?.data?.message || 'Failed to delete message', 'error');
    }
  };

  // Enhanced scrollToBottom with force option and optional check if we should scroll
  const scrollToBottom = (force = false) => {
    // If we just sent a message, ALWAYS scroll to bottom regardless of state
    if (justSentMessage) {
      console.log('Force scrolling to bottom for new message');
      force = true;
      // Clear any highlight-related flags to ensure smooth scrolling
      window.suppressAutoScroll = false;
    } 
    // If global suppression flag is set and we're not sending a message, don't scroll
    else if (window.suppressAutoScroll && !justSentMessage) {
      console.log('Auto-scroll suppressed due to highlight operation');
      return;
    }
    // If we have a highlighted message and we're not sending a message, don't scroll
    else if (highlightedMsgId && !justSentMessage) {
      console.log('Auto-scroll canceled due to highlighted message:', highlightedMsgId);
      return;
    }
    
    if (messagesEndRef.current) {
      const messagesArea = document.querySelector('.messages-area');
      
      // If we just sent a message (justSentMessage is true), force is true
      // We'll always scroll regardless of user position when a new message is sent
      if (force) {
        console.log('Force scrolling to bottom for new message');
        messagesEndRef.current.scrollIntoView({ 
          behavior: 'auto', // Use auto instead of smooth for more reliable scrolling
          block: 'end'
        });
        
        // For more reliable scrolling, also set scrollTop directly
        if (messagesArea) {
          // Use setTimeout to ensure this happens after the DOM updates
          setTimeout(() => {
            messagesArea.scrollTop = messagesArea.scrollHeight;
          }, 50);
          
          // Double-check scroll position again after a slightly longer delay
          setTimeout(() => {
            messagesArea.scrollTop = messagesArea.scrollHeight;
          }, 150);
        }
      } else {
        // For normal scrolling (not a new message), only scroll if near bottom
        const shouldScroll = messagesArea && 
          (messagesArea.scrollHeight - messagesArea.scrollTop - messagesArea.clientHeight < 100);
        
        if (shouldScroll) {
          console.log('Scrolling to bottom (regular scroll)');
          messagesEndRef.current.scrollIntoView({ 
            behavior: 'smooth',
            block: 'end'
          });
        }
      }
    }
  };

  const formatMessageTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isOwnMessage = (message) => {
    if (!currentUser) return false;
    if (typeof message.sender === 'string') {
      return message.sender === currentUser._id;
    }
    return message.sender?._id === currentUser._id;
  };

  const summarizeContent = async (message, contentType = 'text') => {
    if (!selectedConversation) return;

    // Toggle summary display if it exists in messageSummaries
    if (messageSummaries[message._id]) {
      setMessageSummaries((prev) => {
        const { [message._id]: _, ...rest } = prev;
        return rest;
      });
      return;
    }

    // Show existing summary if available
    if (message.summary) {
      setMessageSummaries((prev) => ({
        ...prev,
        [message._id]: message.summary,
      }));
      return;
    }

    // Summarize text messages or documents via API
    setSummarizingMsgId(message._id);
    try {
      if (contentType === 'text') {
        const response = await fetch(
          `${BASE_URL}/api/v1/conversations/${selectedConversation._id}/summarize`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: message.content,
              contentType,
            }),
            credentials: 'include',
          }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Failed to summarize');

        setMessageSummaries((prev) => ({
          ...prev,
          [message._id]: data.summary,
        }));
      } else if (['pdf', 'word', 'excel'].includes(contentType)) {
        // For PDFs, Word, or Excel documents, use the new document summarization endpoint
        const attachment = message.attachments && message.attachments.length > 0 ? message.attachments[0] : null;
        
        if (!attachment?.url) {
          setMessageSummaries((prev) => ({
            ...prev,
            [message._id]: `No document URL available for summarization`,
          }));
          return;
        }

        const response = await fetch(
          `${BASE_URL}/api/v1/conversations/${selectedConversation._id}/summarize-document`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messageId: message._id,
              documentUrl: attachment.url,
              contentType: contentType,
            }),
            credentials: 'include',
          }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Failed to summarize document');

        setMessageSummaries((prev) => ({
          ...prev,
          [message._id]: data.summary,
        }));
      }
    } catch (error) {
      console.error('Summarization error:', error);
      swal('Error', error.message || 'Summarization failed', 'error');
    } finally {
      setSummarizingMsgId(null);
    }
  };

  // Filtered messages based on search term
  const filteredMessages = searchTerm.trim()
    ? messages.filter(
        (msg) =>
          (msg.content && msg.content.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (msg.sender && (msg.sender.firstName + ' ' + msg.sender.lastName).toLowerCase().includes(searchTerm.toLowerCase()))
      )
    : messages;

  // Scroll to and highlight a message by ID
  const handleSelectSearchedMessage = (msgId) => {
    setHighlightedMsgId(msgId);
    setIsSearchPanelOpen(false);
    
    // Prevent any other scrolling operations
    window.suppressAutoScroll = true;
    
    setTimeout(() => {
      const el = document.getElementById(`msg-${msgId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('highlighted-message');
        setTimeout(() => {
          el.classList.remove('highlighted-message');
          // Release the scroll lock after animation completes
          setTimeout(() => {
            window.suppressAutoScroll = false;
          }, 100);
        }, 2000);
      } else {
        // Release the scroll lock if we couldn't find the message
        window.suppressAutoScroll = false;
      }
    }, 100);
  };

  if (!selectedConversation) {
    return (
      <div className="chat-window">
        <div className="chat-placeholder d-flex align-items-center justify-content-center h-100">
          <div className="text-center">
            <i className="fas fa-comments fa-3x text-muted mb-3"></i>
            <h5>Select a Conversation</h5>
            <p className="text-muted">Choose a conversation from the list to start messaging.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-window d-flex flex-column h-100">
      {/* Header */}
      <div className="chat-header p-3 border-bottom">
        <div className="d-flex align-items-center">
          <div className="chat-avatar me-3">
            <img
              src={selectedConversation.avatar || defaultAvatar}
              alt="Chat"
              className="rounded-circle"
              style={{ width: '40px', height: '40px', objectFit: 'cover' }}
            />
          </div>
          <div className="chat-info flex-grow-1">
            <h6 className="mb-0">{selectedConversation.name || 'Chat'}</h6>
            <small className="text-muted">
              {selectedConversation.type === 'DIRECT' ? 'Direct Message' : 'Group Chat'}
            </small>
          </div>
          {/* Info/search button */}
          <button
            className="btn btn-outline-secondary ms-2"
            style={{ borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => setIsSearchPanelOpen(true)}
            title="Search in conversation"
          >
            <i className="fas fa-exclamation-circle" style={{ fontSize: 18, color: '#28a745' }} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div
        className="messages-area flex-grow-1 p-3"
        style={{ overflowY: 'auto', maxHeight: '400px' }}
      >
        {loading ? (
          <div className="text-center">
            <div className="spinner-border text-primary" />
            <p>Loading messages...</p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="text-center">
            <i className="fas fa-comment fa-2x text-muted mb-2"></i>
            <p className="text-muted">No messages found.</p>
          </div>
        ) : (
          <div className="messages-list">
            {filteredMessages.map((message) => {
              const ownMessage = isOwnMessage(message);
              const attachment = message.attachments?.[0];
              // Check if this message is being replied to by any visible message
              const isRepliedTo = filteredMessages.some(m => m.replyTo && ((m.replyTo._id || m.replyTo) === message._id));
              return (
                <div
                  key={message._id}
                  id={`msg-${message._id}`}
                  className={`message-item mb-3 ${ownMessage ? 'text-end' : 'text-start'} relative${highlightedMsgId === message._id ? ' highlighted-message' : ''}${isRepliedTo ? ' reply-background' : ''}`}
                >
                  {/* If this message is a reply, show the original message preview */}
                  {message.replyTo && (
                    <div style={{ marginBottom: 4 }}>
                      {renderReplyPreview(messages.find(m => m._id === (message.replyTo._id || message.replyTo)))}
                    </div>
                  )}
                  <div
                    className={`message-bubble d-inline-block p-3 rounded ${
                      ownMessage ? 'own' : 'other'
                    }`}
                    style={{
                      backgroundColor: ownMessage ? '#28a745' : '#f1f1f1',
                      color: ownMessage ? '#fff' : '#333',
                      maxWidth: '70%',
                      position: 'relative',
                    }}
                  >
                    {/* Reply button */}
                    <button
                      className="btn btn-sm btn-link p-0 position-absolute"
                      style={{ top: 6, right: ownMessage ? 'auto' : 6, left: ownMessage ? 6 : 'auto', color: '#218838' }}
                      title="Reply to this message"
                      onClick={() => setReplyTo(message)}
                    >
                      <i className="fas fa-reply" />
                    </button>
                    <div className="message-content">
                      {message.type === 'VOICE' ? (
                        <VoiceMessageDisplay message={message} isOwnMessage={ownMessage} />
                      ) : message.type === 'FILE' && attachment?.url ? (
                        <>
                          {attachment.mimetype?.startsWith('image/') ? (
                            <img
                              src={attachment.url}
                              alt={attachment.filename || 'uploaded'}
                              style={{ maxWidth: '200px', borderRadius: '8px', cursor: 'pointer' }}
                              onClick={() => setFullscreenMedia(attachment)}
                              onError={(e) => {
                                // Hide broken images for local files that no longer exist
                                if (attachment.url.includes('localhost') && !attachment.url.includes('cloudinary')) {
                                  e.target.style.display = 'none';
                                }
                              }}
                            />
                          ) : attachment.mimetype?.startsWith('video/') ? (
                            <video
                              controls
                              src={attachment.url}
                              style={{ maxWidth: '300px', borderRadius: '8px', cursor: 'pointer' }}
                              onClick={() => setFullscreenMedia(attachment)}
                              onError={(e) => {
                                // Hide broken videos for local files that no longer exist
                                if (attachment.url.includes('localhost') && !attachment.url.includes('cloudinary')) {
                                  e.target.style.display = 'none';
                                }
                              }}
                            />
                          ) : attachment.mimetype === 'application/pdf' ? (
                            <div>
                              {/* Only show iframe for Cloudinary URLs to prevent auto-download */}
                              {attachment.url.includes('cloudinary') ? (
                                <iframe
                                  src={`https://docs.google.com/viewer?url=${encodeURIComponent(attachment.url)}&embedded=true`}
                                  title={attachment.filename || 'Document'}
                                  width="100%"
                                  height="300px"
                                  style={{ border: '1px solid #ccc', borderRadius: '8px', cursor: 'pointer' }}
                                  onClick={() => setFullscreenMedia(attachment)}
                                />
                              ) : (
                                <div
                                  className="file-preview d-flex align-items-center p-2 border rounded"
                                  style={{ cursor: 'pointer', backgroundColor: ownMessage ? '#218838' : '#e9ecef' }}
                                  onClick={() => setFullscreenMedia(attachment)}
                                >
                                  <i className="fas fa-file-pdf fa-2x me-2" style={{ color: ownMessage ? '#fff' : '#c8102e' }}></i>
                                  <span style={{ color: ownMessage ? '#fff' : '#333' }}>
                                    {attachment.filename || 'PDF Document'}
                                  </span>
                                </div>
                              )}
                              <button
                                className={`btn btn-sm ${
                                  ownMessage ? 'btn-outline-light' : 'btn-outline-success'
                                } mt-2`}
                                disabled={summarizingMsgId === message._id}
                                onClick={() => summarizeContent(message, 'pdf')}
                                title="Summarize this document"
                              >
                                {summarizingMsgId === message._id ? (
                                  <span className="spinner-border spinner-border-sm me-1"></span>
                                ) : null}
                                Summarize
                              </button>
                            </div>
                          ) : attachment.mimetype === 'application/msword' ||
                            attachment.mimetype ===
                              'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? (
                            <div>
                              <div
                                className="file-preview d-flex align-items-center p-2 border rounded"
                                style={{ cursor: 'pointer', backgroundColor: ownMessage ? '#218838' : '#e9ecef' }}
                                onClick={() => setFullscreenMedia(attachment)}
                              >
                                <i className="fas fa-file-word fa-2x me-2" style={{ color: ownMessage ? '#fff' : '#007bff' }}></i>
                                <span style={{ color: ownMessage ? '#fff' : '#333' }}>
                                  {attachment.filename || 'Document'}
                                </span>
                              </div>
                              <button
                                className={`btn btn-sm ${
                                  ownMessage ? 'btn-outline-light' : 'btn-outline-success'
                                } mt-2`}
                                disabled={summarizingMsgId === message._id}
                                onClick={() => summarizeContent(message, 'word')}
                                title="Summarize this document"
                              >
                                {summarizingMsgId === message._id ? (
                                  <span className="spinner-border spinner-border-sm me-1"></span>
                                ) : null}
                                Summarize
                              </button>
                            </div>
                          ) : attachment.mimetype === 'application/vnd.ms-excel' ||
                            attachment.mimetype ===
                              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ? (
                            <div>
                              <div
                                className="file-preview d-flex align-items-center p-2 border rounded"
                                style={{ cursor: 'pointer', backgroundColor: ownMessage ? '#218838' : '#e9ecef' }}
                                onClick={() => setFullscreenMedia(attachment)}
                              >
                                <i className="fas fa-file-excel fa-2x me-2" style={{ color: ownMessage ? '#fff' : '#217346' }}></i>
                                <span style={{ color: ownMessage ? '#fff' : '#333' }}>
                                  {attachment.filename || 'Spreadsheet'}
                                </span>
                              </div>
                              <button
                                className={`btn btn-sm ${
                                  ownMessage ? 'btn-outline-light' : 'btn-outline-success'
                                } mt-2`}
                                disabled={summarizingMsgId === message._id}
                                onClick={() => summarizeContent(message, 'excel')}
                                title="Summarize this spreadsheet"
                              >
                                {summarizingMsgId === message._id ? (
                                  <span className="spinner-border spinner-border-sm me-1"></span>
                                ) : null}
                                Summarize
                              </button>
                            </div>
                          ) : (
                            <div
                              className="file-preview d-flex align-items-center p-2 border rounded"
                              style={{ cursor: 'pointer', backgroundColor: ownMessage ? '#218838' : '#e9ecef' }}
                              onClick={() => setFullscreenMedia(attachment)}
                            >
                              <i className="fas fa-file fa-2x me-2" style={{ color: ownMessage ? '#fff' : '#007bff' }}></i>
                              <span style={{ color: ownMessage ? '#fff' : '#333' }}>
                                {message.content || attachment.filename || 'Download file'}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div>
                          <Highlighter
                            searchWords={[searchTerm]}
                            autoEscape={true}
                            textToHighlight={message.content || ''}
                            highlightStyle={{ backgroundColor: '#ffe066', fontWeight: 'bold' }}
                          />
                          <button
                            className={`btn btn-sm ${
                              ownMessage ? 'btn-outline-light' : 'btn-outline-success'
                            } mt-2`}
                            disabled={summarizingMsgId === message._id}
                            onClick={() => summarizeContent(message, 'text')}
                            title="Summarize this message"
                          >
                            {summarizingMsgId === message._id ? (
                              <span className="spinner-border spinner-border-sm me-1"></span>
                            ) : null}
                            Summarize
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="message-time d-flex align-items-center" style={{ fontSize: '12px', opacity: 0.7 }}>
                      {formatMessageTime(message.createdAt)}
                      {ownMessage && (
                        <span style={{ marginLeft: 6 }}>
                          {(() => {
                            // WhatsApp-style tick logic
                            if (!selectedConversation || !message.readBy) return null;
                            const participants = (selectedConversation.participants || []).filter(p => p.user && p.isActive && p.user._id !== currentUser?._id);
                            const readUserIds = message.readBy.map(r => (typeof r.user === 'string' ? r.user : r.user?._id));
                            const allRead = participants.length > 0 && participants.every(p => readUserIds.includes(p.user._id));
                            const anyRead = participants.some(p => readUserIds.includes(p.user._id));
                            // If group: blue ticks if all others read, gray if delivered to all, single gray if only sent
                            // If direct: blue if other read, gray if delivered, single gray if only sent
                            if (participants.length === 1) {
                              // Direct chat
                              if (allRead) {
                                // Two blue ticks
                                return <i className="fas fa-check-double" style={{ color: '#34b7f1', marginLeft: 2 }} title="Read" />;
                              } else if (anyRead) {
                                // Two gray ticks (delivered)
                                return <i className="fas fa-check-double" style={{ color: '#aaa', marginLeft: 2 }} title="Delivered" />;
                              } else {
                                // One gray tick (sent)
                                return <i className="fas fa-check" style={{ color: '#aaa', marginLeft: 2 }} title="Sent" />;
                              }
                            } else if (participants.length > 1) {
                              // Group chat
                              if (allRead) {
                                // Two blue ticks
                                return <i className="fas fa-check-double" style={{ color: '#34b7f1', marginLeft: 2 }} title="Read by all" />;
                              } else if (anyRead) {
                                // Two gray ticks (delivered to some)
                                return <i className="fas fa-check-double" style={{ color: '#aaa', marginLeft: 2 }} title="Delivered to some" />;
                              } else {
                                // One gray tick (sent)
                                return <i className="fas fa-check" style={{ color: '#aaa', marginLeft: 2 }} title="Sent" />;
                              }
                            } else {
                              // Fallback: just sent
                              return <i className="fas fa-check" style={{ color: '#aaa', marginLeft: 2 }} title="Sent" />;
                            }
                          })()}
                        </span>
                      )}
                    </div>

                    <MessageReactions message={message} onReactionUpdate={() => fetchMessages()} />

                    {ownMessage && (
                      <div className="message-actions mt-2">
                        <button
                          className="btn btn-sm btn-outline-light"
                          onClick={() => handleDeleteMessage(message._id)}
                          title="Delete message"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    )}

                    {messageSummaries[message._id] && (
                      <div
                        className="summary-popup position-absolute rounded p-3"
                        style={{
                          maxWidth: '320px',
                          maxHeight: '250px',
                          overflowY: 'auto',
                          zIndex: 1000,
                          background: 'linear-gradient(145deg, #ffffff, #f0f4f8)',
                          border: '1px solid #e0e4e8',
                          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15), 0 2px 6px rgba(0, 0, 0, 0.1)',
                          borderRadius: '12px',
                          transition: 'all 0.3s ease',
                          [ownMessage ? 'left' : 'right']: '-340px',
                          top: '0',
                        }}
                      >
                        <div
                          className="d-flex justify-content-between align-items-center mb-2"
                          style={{ borderBottom: '1px solid #e0e4e8', paddingBottom: '8px' }}
                        >
                          <strong style={{ fontSize: '16px', color: '#1a3c5e' }}>Summary</strong>
                          <button
                            className="text-muted"
                            style={{
                              background: 'none',
                              border: 'none',
                              fontSize: '18px',
                              color: '#6b7280',
                              cursor: 'pointer',
                            }}
                            onClick={() =>
                              setMessageSummaries((prev) => {
                                const { [message._id]: _, ...rest } = prev;
                                return rest;
                              })
                            }
                          >
                            ×
                          </button>
                        </div>
                        <p
                          style={{
                            fontSize: '14px',
                            color: '#374151',
                            lineHeight: '1.5',
                            whiteSpace: 'pre-wrap',
                            margin: 0,
                          }}
                        >
                          {messageSummaries[message._id]}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="message-input p-3 border-top" style={{ backgroundColor: '#f8fafc' }}>
        {/* Reply preview above input */}
        {replyTo && (
          <div className="d-flex align-items-center mb-2" style={{ maxWidth: 400 }}>
            {renderReplyPreview(replyTo)}
            <button
              className="btn btn-sm btn-link ms-2"
              style={{ color: '#888', fontSize: 18 }}
              onClick={() => setReplyTo(null)}
              title="Cancel reply"
            >
              <i className="fas fa-times-circle" />
            </button>
          </div>
        )}
        <form onSubmit={handleSendMessage}>
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              disabled={sending || isRecording}
              autoComplete="off"
              style={{
                borderRadius: '20px',
                border: '1px solid #d1d5db',
                padding: '10px 15px',
              }}
            />
            <EmojiPicker onEmojiSelect={handleEmojiSelect} position="top" className="me-2" />
            <input
              type="file"
              style={{ display: 'none' }}
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn btn-outline-secondary me-2"
              onClick={triggerFileSelect}
              disabled={uploadingFile || sending || isRecording}
              title="Attach file"
              style={{ borderRadius: '20px' }}
            >
              {uploadingFile ? (
                <span className="spinner-border spinner-border-sm"></span>
              ) : (
                <i className="fas fa-paperclip"></i>
              )}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                if (!isRecording) {
                  setIsRecording(true);
                  setShowVoiceComponent(true);
                }
              }}
              disabled={sending}
              title="Record voice message"
              style={{ borderRadius: '20px' }}
            >
              <i className="fas fa-microphone"></i>
            </button>
            <button
              type="submit"
              className="btn btn-success"
              disabled={!newMessage.trim() || sending || isRecording}
              title="Send message"
              style={{ borderRadius: '20px' }}
            >
              {sending ? (
                <span className="spinner-border spinner-border-sm"></span>
              ) : (
                <i className="fas fa-paper-plane"></i>
              )}
            </button>
          </div>
        </form>

        {showVoiceComponent && (
          <div className="mt-3">
            <VoiceMessage
              onSendVoice={handleSendVoiceMessage}
              isRecording={isRecording}
              setIsRecording={setIsRecording}
              onClose={() => setShowVoiceComponent(false)}
            />
          </div>
        )}
      </div>

      {/* Fullscreen Media Viewer Overlay */}
      {fullscreenMedia && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.85)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1050,
            flexDirection: 'column',
            padding: '10px',
          }}
        >
          <button
            onClick={() => setFullscreenMedia(null)}
            style={{
              position: 'absolute',
              top: '15px',
              right: '15px',
              fontSize: '30px',
              color: 'white',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              zIndex: 1100,
            }}
            aria-label="Close fullscreen viewer"
          >
            ×
          </button>

          {fullscreenMedia.mimetype?.startsWith('image/') && (
            <img
              src={fullscreenMedia.url}
              alt={fullscreenMedia.filename}
              style={{ maxHeight: '80vh', maxWidth: '90vw', borderRadius: '8px' }}
            />
          )}

          {fullscreenMedia.mimetype?.startsWith('video/') && (
            <video
              controls
              src={fullscreenMedia.url}
              style={{ maxHeight: '80vh', maxWidth: '90vw', borderRadius: '8px' }}
              autoPlay
            />
          )}

          {fullscreenMedia.mimetype === 'application/pdf' && (
            <iframe
              src={fullscreenMedia.url}
              title={fullscreenMedia.filename || 'Document'}
              width="80vw"
              height="80vh"
              style={{ border: 'none', borderRadius: '8px' }}
            />
          )}

          {(fullscreenMedia.mimetype === 'application/msword' ||
            fullscreenMedia.mimetype ===
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document') && (
            <div
              className="file-preview d-flex flex-column align-items-center p-3"
              style={{ backgroundColor: '#fff', borderRadius: '8px', maxWidth: '90vw', maxHeight: '80vh' }}
            >
              <i className="fas fa-file-word fa-3x mb-2" style={{ color: '#007bff' }}></i>
              <span style={{ color: '#333', fontSize: '16px', textAlign: 'center' }}>
                {fullscreenMedia.filename || 'Document'}
              </span>
              <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center' }}>
                Click below to download the Word document
              </p>
            </div>
          )}

          {(fullscreenMedia.mimetype === 'application/vnd.ms-excel' ||
            fullscreenMedia.mimetype ===
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') && (
            <div
              className="file-preview d-flex flex-column align-items-center p-3"
              style={{ backgroundColor: '#fff', borderRadius: '8px', maxWidth: '90vw', maxHeight: '80vh' }}
            >
              <i className="fas fa-file-excel fa-3x mb-2" style={{ color: '#217346' }}></i>
              <span style={{ color: '#333', fontSize: '16px', textAlign: 'center' }}>
                {fullscreenMedia.filename || 'Spreadsheet'}
              </span>
              <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center' }}>
                Click below to download the Excel spreadsheet
              </p>
            </div>
          )}

          <a
            href={fullscreenMedia.url}
            download={fullscreenMedia.filename}
            style={{
              marginTop: '15px',
              padding: '10px 20px',
              backgroundColor: '#28a745',
              color: 'white',
              borderRadius: '5px',
              textDecoration: 'none',
              fontWeight: 'bold',
              zIndex: 1100,
            }}
          >
            Download
          </a>
        </div>
      )}

      {/* Conversation Search Side Panel */}
      <ConversationSearchPanel
        isOpen={isSearchPanelOpen}
        onClose={() => setIsSearchPanelOpen(false)}
        messages={messages}
        onSelectMessage={handleSelectSearchedMessage}
        currentUser={currentUser}
        selectedConversation={selectedConversation}
      />
    </div>
  );
};

export default ChatWindow;