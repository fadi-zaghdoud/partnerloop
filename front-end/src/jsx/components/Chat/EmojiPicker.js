import React, { useState, useRef, useEffect } from 'react';

const EmojiPicker = ({ onEmojiSelect, position = 'bottom', className = '' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pickerStyle, setPickerStyle] = useState({});
  const pickerRef = useRef(null);
  const buttonRef = useRef(null);

  // Common emojis for reactions
  const commonEmojis = [
    '👍', '👎', '❤️', '😊', '😂', '😍', '😮', '😢', '😡', '🎉',
    '👏', '🙏', '🔥', '💯', '✨', '💪', '🤔', '😎', '🥳', '😴'
  ];

  // Extended emoji categories
  const emojiCategories = {
    'Smileys': ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚'],
    'Gestures': ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👋', '🤚', '🖐️', '✋', '🖖', '👌'],
    'Hearts': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
    'Objects': ['🔥', '💯', '✨', '💫', '⭐', '🌟', '💥', '⚡', '💢', '💦', '💨', '💬', '🗨️', '🗯️', '💭', '💤', '💋', '💌', '💘', '💝'],
    'Symbols': ['✅', '❌', '❎', '❓', '❔', '❕', '❗', '💯', '💢', '♨️', '💠', '🔶', '🔷', '🔸', '🔹', '🔺', '🔻', '💎', '🔮', '🔯']
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target) && !buttonRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Positioning logic
      setTimeout(() => {
        if (pickerRef.current && buttonRef.current) {
          const pickerRect = pickerRef.current.getBoundingClientRect();
          const buttonRect = buttonRef.current.getBoundingClientRect();
          const sidebarWidth = 300; // Adjust if your sidebar is a different width
          let left = 0;
          // If the picker would be cut off by the sidebar, shift it right
          if (buttonRect.left < sidebarWidth) {
            left = sidebarWidth - buttonRect.left + 8;
          }
          // If the picker would overflow the right edge, shift it left
          const rightOverflow = (buttonRect.left + pickerRect.width) > window.innerWidth;
          if (rightOverflow) {
            left = window.innerWidth - (buttonRect.left + pickerRect.width) - 8;
          }
          setPickerStyle({ left });
        }
      }, 0);
    } else {
      setPickerStyle({});
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleEmojiClick = (emoji) => {
    onEmojiSelect(emoji);
    setIsOpen(false);
    setSearchTerm('');
  };

  const filteredEmojis = () => {
    if (!searchTerm) return commonEmojis;
    
    const allEmojis = Object.values(emojiCategories).flat();
    return allEmojis.filter(emoji => 
      emoji.includes(searchTerm) || 
      emoji.charCodeAt(0).toString(16).includes(searchTerm.toLowerCase())
    );
  };

  return (
    <div className={`emoji-picker-container ${className}`}>
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm"
        onClick={() => setIsOpen(!isOpen)}
        title="Add emoji"
        ref={buttonRef}
      >
        😊
      </button>
      
      {isOpen && (
        <div
          className={`emoji-picker ${position === 'top' ? 'emoji-picker-top' : 'emoji-picker-bottom'}`}
          ref={pickerRef}
          style={pickerStyle}
        >
          <div className="emoji-picker-header">
            <input
              type="text"
              placeholder="Search emojis..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-control form-control-sm"
            />
          </div>
          
          <div className="emoji-picker-content">
            {searchTerm ? (
              <div className="emoji-grid">
                {filteredEmojis().map((emoji, index) => (
                  <button
                    key={index}
                    className="emoji-item"
                    onClick={() => handleEmojiClick(emoji)}
                    title={emoji}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="emoji-section">
                  <h6 className="emoji-section-title">Quick Reactions</h6>
                  <div className="emoji-grid">
                    {commonEmojis.map((emoji, index) => (
                      <button
                        key={index}
                        className="emoji-item"
                        onClick={() => handleEmojiClick(emoji)}
                        title={emoji}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
                
                {Object.entries(emojiCategories).map(([category, emojis]) => (
                  <div key={category} className="emoji-section">
                    <h6 className="emoji-section-title">{category}</h6>
                    <div className="emoji-grid">
                      {emojis.slice(0, 20).map((emoji, index) => (
                        <button
                          key={index}
                          className="emoji-item"
                          onClick={() => handleEmojiClick(emoji)}
                          title={emoji}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default EmojiPicker; 