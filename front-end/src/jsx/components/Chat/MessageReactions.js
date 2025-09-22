import React, { useState } from 'react';
import EmojiPicker from './EmojiPicker';
import { addReaction, removeReaction } from '../../../services/ChatService';
import { getCurrentUser } from '../../../services/UserService';

const MessageReactions = ({ message, onReactionUpdate }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await getCurrentUser();
        setCurrentUser(response.data.user);
      } catch (error) {
        console.error('Error fetching current user:', error);
      }
    };
    fetchCurrentUser();
  }, []);

  // Group reactions by emoji
  const groupedReactions = message.reactions?.reduce((acc, reaction) => {
    if (!acc[reaction.emoji]) {
      acc[reaction.emoji] = [];
    }
    acc[reaction.emoji].push(reaction);
    return acc;
  }, {}) || {};

  const handleReactionClick = async (emoji) => {
    if (!currentUser) return;
    setIsLoading(true);
    try {
      // Find the user's current reaction (if any)
      const userReaction = message.reactions?.find(
        reaction => reaction.user._id === currentUser._id
      );
      if (userReaction && userReaction.emoji === emoji) {
        // Remove reaction if clicking the same emoji
        await removeReaction(message._id);
      } else {
        // If user has a different reaction, remove it first
        if (userReaction) {
          await removeReaction(message._id);
        }
        // Add the new reaction
        await addReaction(message._id, emoji);
      }
      // Always fetch the updated message from the backend after a reaction
      if (onReactionUpdate) {
        setTimeout(() => onReactionUpdate(message._id), 200);
      }
    } catch (error) {
      console.error('Error handling reaction:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmojiSelect = async (emoji) => {
    await handleReactionClick(emoji);
  };

  const hasUserReacted = (emoji) => {
    if (!currentUser || !message.reactions) return false;
    return message.reactions.some(
      reaction => reaction.user._id === currentUser._id && reaction.emoji === emoji
    );
  };

  return (
    <div className="message-reactions">
      {/* Display existing reactions */}
      {Object.entries(groupedReactions).map(([emoji, reactions]) => (
        <button
          key={emoji}
          className={`reaction-button ${hasUserReacted(emoji) ? 'active' : ''} ${isLoading ? 'loading' : ''}`}
          onClick={() => handleReactionClick(emoji)}
          disabled={isLoading}
          title={`${reactions.length} reaction${reactions.length > 1 ? 's' : ''}`}
        >
          <span className="reaction-emoji">{emoji}</span>
          <span className="reaction-count">{reactions.length}</span>
        </button>
      ))}
      
      {/* Add reaction button */}
      <EmojiPicker
        onEmojiSelect={handleEmojiSelect}
        position="top"
        className="add-reaction-picker"
      />
    </div>
  );
};

export default MessageReactions; 