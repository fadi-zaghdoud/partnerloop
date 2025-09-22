import React, { useState } from 'react';
import Highlighter from 'react-highlight-words';

const panelStyle = {
  position: 'fixed',
  top: 0,
  right: 0,
  width: 380,
  height: '100%',
  background: '#fff',
  boxShadow: '-2px 0 16px rgba(0,0,0,0.08)',
  zIndex: 2000,
  transition: 'transform 0.3s cubic-bezier(.4,0,.2,1)',
  display: 'flex',
  flexDirection: 'column',
};

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100vw',
  height: '100vh',
  background: 'rgba(0,0,0,0.15)',
  zIndex: 1999,
};

const BASE_URL = 'http://localhost:5000';

export default function ConversationSearchPanel({ isOpen, onClose, messages, onSelectMessage, currentUser, selectedConversation }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('search');
  const [fullscreenMedia, setFullscreenMedia] = useState(null);
  const [messageSummaries, setMessageSummaries] = useState({});
  const [summarizingMsgId, setSummarizingMsgId] = useState(null);
  const [chatSummary, setChatSummary] = useState(null);
  const [numMessages, setNumMessages] = useState(5);
  const [summarizingChat, setSummarizingChat] = useState(false);
  const [summaryError, setSummaryError] = useState(null);

  if (!isOpen) return null;

  const filtered = searchTerm.trim()
    ? messages.filter((msg) => {
        const matchesContent = msg.content && msg.content.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSender =
          msg.sender &&
          (msg.sender.firstName + ' ' + msg.sender.lastName).toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFile =
          msg.type === 'FILE' &&
          msg.attachments?.[0]?.filename?.toLowerCase().includes(searchTerm.toLowerCase());
        console.log('Message:', msg, 'Matches:', { matchesContent, matchesSender, matchesFile });
        return matchesContent || matchesSender || matchesFile;
      })
    : [];

  const fileMessages = messages.filter((msg) => msg.type === 'FILE' && msg.attachments?.[0]?.url);
  console.log('File messages for archive:', fileMessages);

  const handleSummarizeContent = async (message, contentType = 'text') => {
    if (!selectedConversation) {
      setSummaryError('No conversation selected');
      return;
    }

    if (messageSummaries[message._id]) {
      setMessageSummaries((prev) => {
        const { [message._id]: _, ...rest } = prev;
        return rest;
      });
      return;
    }

    if (message.summary) {
      setMessageSummaries((prev) => ({
        ...prev,
        [message._id]: message.summary,
      }));
      return;
    }

    setSummarizingMsgId(message._id);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${BASE_URL}/api/v1/conversations/${selectedConversation._id}/summarize`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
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
    } catch (error) {
      console.error('Summarization error:', error);
      setSummaryError(error.message || 'Failed to summarize message');
    } finally {
      setSummarizingMsgId(null);
    }
  };

  const handleSummarizeChat = async () => {
    console.log('handleSummarizeChat called with:', { numMessages, selectedConversation, currentUser });
    if (!selectedConversation || !currentUser) {
      console.log('Missing selectedConversation or currentUser:', { selectedConversation, currentUser });
      setSummaryError('Please select a conversation and ensure you are logged in');
      return;
    }
    if (!numMessages || numMessages < 1 || numMessages > 50) {
      setSummaryError('Number of messages must be between 1 and 50');
      console.log('Invalid numMessages:', numMessages);
      return;
    }

    setSummarizingChat(true);
    setSummaryError(null);
    setChatSummary(null);
    try {
      console.log('Sending summarize-chat request to:', `${BASE_URL}/api/v1/conversations/${selectedConversation._id}/summarize-chat`);
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${BASE_URL}/api/v1/conversations/${selectedConversation._id}/summarize-chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            userId: currentUser._id,
            numMessages,
          }),
          credentials: 'include',
        }
      );
      console.log('summarize-chat response status:', response.status, response.statusText);
      const data = await response.json();
      console.log('summarize-chat response data:', data);
      if (!response.ok) throw new Error(data.message || 'Failed to summarize chat');

      setChatSummary(data.summary);
    } catch (error) {
      console.error('Chat summarization error:', error);
      setSummaryError(error.message || 'Failed to summarize chat');
    } finally {
      setSummarizingChat(false);
    }
  };

  const renderFilePreview = (attachment, message, isOwnMessage) => {
    if (!attachment?.url) {
      console.log('No URL for attachment:', attachment);
      return <span className="text-muted">[File]</span>;
    }

    const { mimetype, filename, url } = attachment;

    return (
      <>
        {mimetype?.startsWith('image/') ? (
          <img
            src={url}
            alt={filename || 'uploaded'}
            style={{ maxWidth: '100px', borderRadius: '6px', cursor: 'pointer' }}
            onClick={() => setFullscreenMedia(attachment)}
          />
        ) : mimetype?.startsWith('video/') ? (
          <video
            controls
            src={url}
            style={{ maxWidth: '100px', borderRadius: '6px', cursor: 'pointer' }}
            onClick={() => setFullscreenMedia(attachment)}
          />
        ) : mimetype === 'application/pdf' ? (
          <div>
            <iframe
              src={url}
              title={filename || 'Document'}
              width="100px"
              height="60px"
              style={{ border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer' }}
              onClick={() => setFullscreenMedia(attachment)}
            />
            <button
              className={`btn btn-sm ${isOwnMessage ? 'btn-outline-light' : 'btn-outline-success'} mt-2`}
              disabled={summarizingMsgId === message._id}
              onClick={() => handleSummarizeContent(message, 'pdf')}
              title="Summarize this document"
            >
              {summarizingMsgId === message._id ? (
                <span className="spinner-border spinner-border-sm me-1"></span>
              ) : null}
              Summarize
            </button>
          </div>
        ) : mimetype === 'application/msword' ||
          mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? (
          <div>
            <div
              className="file-preview d-flex align-items-center p-2 border rounded"
              style={{ cursor: 'pointer', backgroundColor: isOwnMessage ? '#218838' : '#e9ecef' }}
              onClick={() => setFullscreenMedia(attachment)}
            >
              <i className="fas fa-file-word fa-lg me-2" style={{ color: isOwnMessage ? '#fff' : '#007bff' }} />
              <span style={{ color: isOwnMessage ? '#fff' : '#333' }}>
                {filename || 'Word Document'}
              </span>
            </div>
            <button
              className={`btn btn-sm ${isOwnMessage ? 'btn-outline-light' : 'btn-outline-success'} mt-2`}
              disabled={summarizingMsgId === message._id}
              onClick={() => handleSummarizeContent(message, 'word')}
              title="Summarize this document"
            >
              {summarizingMsgId === message._id ? (
                <span className="spinner-border spinner-border-sm me-1"></span>
              ) : null}
              Summarize
            </button>
          </div>
        ) : mimetype === 'application/vnd.ms-excel' ||
          mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ? (
          <div>
            <div
              className="file-preview d-flex align-items-center p-2 border rounded"
              style={{ cursor: 'pointer', backgroundColor: isOwnMessage ? '#218838' : '#e9ecef' }}
              onClick={() => setFullscreenMedia(attachment)}
            >
              <i className="fas fa-file-excel fa-lg me-2" style={{ color: isOwnMessage ? '#fff' : '#217346' }} />
              <span style={{ color: isOwnMessage ? '#fff' : '#333' }}>
                {filename || 'Excel Spreadsheet'}
              </span>
            </div>
            <button
              className={`btn btn-sm ${isOwnMessage ? 'btn-outline-light' : 'btn-outline-success'} mt-2`}
              disabled={summarizingMsgId === message._id}
              onClick={() => handleSummarizeContent(message, 'excel')}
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
            style={{ cursor: 'pointer', backgroundColor: isOwnMessage ? '#218838' : '#e9ecef' }}
            onClick={() => setFullscreenMedia(attachment)}
          >
            <i className="fas fa-file fa-lg me-2" style={{ color: isOwnMessage ? '#fff' : '#007bff' }} />
            <span style={{ color: isOwnMessage ? '#fff' : '#333' }}>
              {message.content || filename || 'Download file'}
            </span>
          </div>
        )}
        {messageSummaries[message._id] && (
          <div
            className="summary-popup position-absolute rounded p-3"
            style={{
              maxWidth: '250px',
              maxHeight: '150px',
              overflowY: 'auto',
              zIndex: 2100,
              background: 'linear-gradient(145deg, #ffffff, #f0f4f8)',
              border: '1px solid #e0e4e8',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15), 0 2px 6px rgba(0, 0, 0, 0.1)',
              borderRadius: '12px',
              transition: 'all 0.3s ease',
              right: '10px',
              top: '10px',
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center mb-2"
              style={{ borderBottom: '1px solid #e0e4e8', paddingBottom: '8px' }}
            >
              <strong style={{ fontSize: '14px', color: '#1a3c5e' }}>Summary</strong>
              <button
                className="text-muted"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '16px',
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
                fontSize: '12px',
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
      </>
    );
  };

  return (
    <>
      <div style={overlayStyle} onClick={onClose} />
      <div style={{ ...panelStyle, transform: isOpen ? 'translateX(0)' : 'translateX(100%)' }}>
        <div style={{ padding: 20, borderBottom: '1px solid #eee', display: 'flex', alignItems: 'center' }}>
          <input
            type="text"
            className="form-control"
            placeholder="Search in conversation..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ borderRadius: 20, flex: 1, marginRight: 12 }}
            autoFocus
          />
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: 22, color: '#888', cursor: 'pointer' }}
          >
            &times;
          </button>
        </div>
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #eee',
            padding: '10px 20px',
            backgroundColor: '#f8f9fa',
          }}
        >
          <button
            style={{
              flex: 1,
              padding: '10px',
              background: activeTab === 'search' ? '#fff' : 'transparent',
              border: activeTab === 'search' ? '1px solid #ddd' : 'none',
              borderBottom: activeTab === 'search' ? 'none' : '1px solid #ddd',
              cursor: 'pointer',
              fontWeight: activeTab === 'search' ? '600' : '400',
              color: activeTab === 'search' ? '#1a3c5e' : '#6b7280',
            }}
            onClick={() => setActiveTab('search')}
          >
            Search
          </button>
          <button
            style={{
              flex: 1,
              padding: '10px',
              background: activeTab === 'archive' ? '#fff' : 'transparent',
              border: activeTab === 'archive' ? '1px solid #ddd' : 'none',
              borderBottom: activeTab === 'archive' ? 'none' : '1px solid #ddd',
              cursor: 'pointer',
              fontWeight: activeTab === 'archive' ? '600' : '400',
              color: activeTab === 'archive' ? '#1a3c5e' : '#6b7280',
            }}
            onClick={() => setActiveTab('archive')}
          >
            Archive
          </button>
          <button
            style={{
              flex: 1,
              padding: '10px',
              background: activeTab === 'summarize' ? '#fff' : 'transparent',
              border: activeTab === 'summarize' ? '1px solid #ddd' : 'none',
              borderBottom: activeTab === 'summarize' ? 'none' : '1px solid #ddd',
              cursor: 'pointer',
              fontWeight: activeTab === 'summarize' ? '600' : '400',
              color: activeTab === 'summarize' ? '#1a3c5e' : '#6b7280',
            }}
            onClick={() => setActiveTab('summarize')}
          >
            Summarize Chat
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          {activeTab === 'search' ? (
            <>
              {searchTerm && filtered.length === 0 && (
                <div className="text-muted text-center mt-4">No results found.</div>
              )}
              {filtered.map((msg) => {
                const isOwnMessage = msg.sender?._id === currentUser?._id;
                console.log('Rendering search result message:', msg);
                return (
                  <div
                    key={msg._id}
                    style={{
                      padding: '12px 0',
                      borderBottom: '1px solid #f2f2f2',
                      cursor: 'pointer',
                      transition: 'background-color 0.2s',
                      position: 'relative',
                    }}
                    onClick={() => onSelectMessage(msg._id)}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8f9fa')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <div
                      style={{
                        fontWeight: isOwnMessage ? 500 : 600,
                        color: '#1a3c5e',
                        fontSize: 15,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>
                        {msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}` : 'Unknown'}
                      </span>
                      <span style={{ fontSize: 12, color: '#888' }}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={{ fontSize: 15, color: '#333', marginTop: 4, maxWidth: '100%' }}>
                      {msg.type === 'FILE' && msg.attachments?.[0] ? (
                        renderFilePreview(msg.attachments[0], msg, isOwnMessage)
                      ) : msg.type === 'VOICE' ? (
                        <span className="text-muted">[Voice message]</span>
                      ) : (
                        <div>
                          <Highlighter
                            searchWords={[searchTerm]}
                            autoEscape={true}
                            textToHighlight={msg.content || ''}
                            highlightStyle={{ backgroundColor: '#ffe066', fontWeight: 'bold' }}
                          />
                          <button
                            className={`btn btn-sm ${isOwnMessage ? 'btn-outline-light' : 'btn-outline-success'} mt-2`}
                            disabled={summarizingMsgId === msg._id}
                            onClick={() => handleSummarizeContent(msg, 'text')}
                            title="Summarize this message"
                          >
                            {summarizingMsgId === msg._id ? (
                              <span className="spinner-border spinner-border-sm me-1"></span>
                            ) : null}
                            Summarize
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          ) : activeTab === 'archive' ? (
            <>
              {fileMessages.length === 0 && (
                <div className="text-muted text-center mt-4">No files found in this conversation.</div>
              )}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
                  gap: '10px',
                  padding: '10px 0',
                }}
              >
                {fileMessages.map((msg) => {
                  const isOwnMessage = msg.sender?._id === currentUser?._id;
                  console.log('Rendering archive message:', msg);
                  return (
                    <div
                      key={msg._id}
                      style={{
                        position: 'relative',
                        cursor: 'pointer',
                      }}
                      onClick={() => onSelectMessage(msg._id)}
                    >
                      {renderFilePreview(msg.attachments[0], msg, isOwnMessage)}
                      <div
                        style={{
                          fontSize: 12,
                          color: '#888',
                          textAlign: 'center',
                          marginTop: 4,
                        }}
                      >
                        {new Date(msg.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div>
              <div className="mb-4">
                <label
                  htmlFor="numMessages"
                  style={{
                    fontSize: 14,
                    color: '#1a3c5e',
                    fontWeight: '600',
                    marginBottom: 8,
                    display: 'block',
                  }}
                >
                  Number of Messages to Summarize (1–50)
                </label>
                <input
                  type="number"
                  id="numMessages"
                  className="form-control"
                  value={numMessages}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || (value >= 1 && value <= 50)) {
                      setNumMessages(value === '' ? '' : Number(value));
                      setSummaryError(null);
                    }
                  }}
                  min="1"
                  max="50"
                  style={{ borderRadius: 20 }}
                  placeholder="Enter number of messages"
                />
              </div>
              <button
                className="btn btn-success btn-sm mb-3"
                onClick={handleSummarizeChat}
                disabled={summarizingChat || !numMessages || numMessages < 1 || numMessages > 50}
              >
                {summarizingChat ? (
                  <span className="spinner-border spinner-border-sm me-1"></span>
                ) : null}
                Summarize Chat
              </button>
              {summaryError && (
                <div className="alert alert-danger" style={{ fontSize: 14, padding: '10px 15px' }}>
                  {summaryError}
                </div>
              )}
              {chatSummary && (
                <div
                  className="rounded p-3"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '300px',
                    overflowY: 'auto',
                    background: 'linear-gradient(145deg, #ffffff, #f0f4f8)',
                    border: '1px solid #e0e4e8',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15), 0 2px 6px rgba(0, 0, 0, 0.1)',
                    borderRadius: '12px',
                  }}
                >
                  <div
                    className="d-flex justify-content-between align-items-center mb-2"
                    style={{ borderBottom: '1px solid #e0e4e8', paddingBottom: '8px' }}
                  >
                    <strong style={{ fontSize: '14px', color: '#1a3c5e' }}>Chat Summary</strong>
                    <button
                      className="text-muted"
                      style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '16px',
                        color: '#6b7280',
                        cursor: 'pointer',
                      }}
                      onClick={() => setChatSummary(null)}
                    >
                      ×
                    </button>
                  </div>
                  <p
                    style={{
                      fontSize: '12px',
                      color: '#374151',
                      lineHeight: '1.5',
                      whiteSpace: 'pre-wrap',
                      margin: 0,
                    }}
                  >
                    {chatSummary}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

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
            zIndex: 2050,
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
              zIndex: 2100,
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
            fullscreenMedia.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') && (
            <div
              className="file-preview d-flex flex-column align-items-center p-3"
              style={{ backgroundColor: '#fff', borderRadius: '8px', maxWidth: '90vw', maxHeight: '80vh' }}
            >
              <i className="fas fa-file-word fa-3x mb-2" style={{ color: '#007bff' }} />
              <span style={{ color: '#333', fontSize: '16px', textAlign: 'center' }}>
                {fullscreenMedia.filename || 'Word Document'}
              </span>
              <p style={{ color: '#6b7280', fontSize: '14px', textAlign: 'center' }}>
                Click below to download the Word document
              </p>
            </div>
          )}

          {(fullscreenMedia.mimetype === 'application/vnd.ms-excel' ||
            fullscreenMedia.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') && (
            <div
              className="file-preview d-flex flex-column align-items-center p-3"
              style={{ backgroundColor: '#fff', borderRadius: '8px', maxWidth: '90vw', maxHeight: '80vh' }}
            >
              <i className="fas fa-file-excel fa-3x mb-2" style={{ color: '#217346' }} />
              <span style={{ color: '#333', fontSize: '16px', textAlign: 'center' }}>
                {fullscreenMedia.filename || 'Excel Spreadsheet'}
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
              zIndex: 2100,
            }}
          >
            Download
          </a>
        </div>
      )}
    </>
  );
}