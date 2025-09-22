import React, { useState } from 'react';

const VoiceMessageDisplay = ({ message, isOwnMessage }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = React.useRef(null);

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds) || seconds === Infinity) {
      return '0:00';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getDuration = () => {
    // Try to get duration from audio element first, then from message data
    if (duration && !isNaN(duration) && duration !== Infinity) {
      return duration;
    }
    if (message.voiceDuration && !isNaN(message.voiceDuration)) {
      return message.voiceDuration;
    }
    return 0;
  };

  const handlePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handlePlay = () => {
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  return (
    <div className="voice-message-display">
      <div className="voice-controls">
        <button 
          className="btn btn-sm btn-outline-primary voice-play-btn"
          onClick={handlePlayPause}
        >
          <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
        </button>
        
        <div className="voice-info">
          <div className="voice-duration">
            {formatTime(currentTime)} / {formatTime(getDuration())}
          </div>
          <div className="voice-waveform">
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
          </div>
        </div>
      </div>
      
      <audio
        ref={audioRef}
        src={message.voiceUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        onPlay={handlePlay}
        onPause={handlePause}
        preload="metadata"
      />
    </div>
  );
};

export default VoiceMessageDisplay; 