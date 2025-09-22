import React, { useState, useRef, useEffect } from 'react';
import { uploadVoice } from '../../../services/ChatService';

const VoiceMessage = ({ onSendVoice, isRecording, setIsRecording, onClose }) => {
  const [audioBlob, setAudioBlob] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const mediaRecorderRef = useRef(null);
  const intervalRef = useRef(null);



  useEffect(() => {
    if (isRecording) {
      startRecording();
    }
    // Don't automatically stop recording when isRecording becomes false
    // Let the user manually stop it to preserve the audio blob
  }, [isRecording]);





  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      const chunks = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        chunks.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        
        // Stop the stream first
        stream.getTracks().forEach(track => track.stop());
        
        // Set the blob and show preview
        setAudioBlob(blob);
        setShowPreview(true);
        
        // Force a re-render by updating recording time
        setRecordingTime(0);
      };

      mediaRecorderRef.current.start();
      
      // Start timer
      intervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone. Please check permissions.');
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const handleSendVoice = async () => {
    if (!audioBlob) {
      return;
    }

    setIsUploading(true);
    try {
      // Create a file from the blob
      const voiceFile = new File([audioBlob], 'voice-message.webm', { type: 'audio/webm' });
      
      // Calculate actual audio duration
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      
      // Wait for audio to load to get duration
      await new Promise((resolve, reject) => {
        audio.addEventListener('loadedmetadata', () => {
          resolve();
        });
        audio.addEventListener('error', reject);
        audio.load();
      });
      
      const actualDuration = audio.duration;
      
      // Upload the voice file
      const uploadResponse = await uploadVoice(voiceFile);
      
      // Send the voice message
      const voiceMessageData = {
        type: 'VOICE',
        content: 'Voice message',
        voiceUrl: uploadResponse.data.voiceUrl,
        voiceDuration: actualDuration
      };

      await onSendVoice(voiceMessageData);
      
      // Clean up
      URL.revokeObjectURL(audioUrl);
      
      // Reset state
      setAudioBlob(null);
      setRecordingTime(0);
      if (onClose) onClose();
    } catch (error) {
      console.error('Error sending voice message:', error);
      alert('Failed to send voice message');
    } finally {
      setIsUploading(false);
    }
  };

  const cancelRecording = () => {
    stopRecording();
    setAudioBlob(null);
    setRecordingTime(0);
    setIsRecording(false);
    if (onClose) onClose();
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };


  
  return (
    <div className="voice-message-container">
      
      {!showPreview ? (
        <div className="recording-controls">
          {isRecording ? (
            <div className="recording-active">
              <div className="recording-indicator">
                <div className="recording-dot"></div>
                <span>Recording... {formatTime(recordingTime)}</span>
              </div>
              <div className="recording-buttons">
                <button 
                  className="btn btn-warning btn-sm me-2"
                  onClick={() => {
                    stopRecording();
                    setIsRecording(false);
                  }}
                >
                  Stop Recording
                </button>
                <button 
                  className="btn btn-danger btn-sm"
                  onClick={cancelRecording}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button 
              className="btn btn-primary btn-sm"
              onClick={() => setIsRecording(true)}
            >
              <i className="fas fa-microphone me-1"></i>
              Record Voice
            </button>
          )}
        </div>
      ) : (
        <div className="voice-preview">
          <h5>🎵 AUDIO PREVIEW</h5>
          {audioBlob && (
            <audio controls src={URL.createObjectURL(audioBlob)} className="mb-2" />
          )}
          <div className="voice-actions">
            <button 
              className="btn btn-success btn-sm me-2"
              onClick={handleSendVoice}
              disabled={isUploading}
            >
              {isUploading ? (
                <>
                  <i className="fas fa-spinner fa-spin me-1"></i>
                  Sending...
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane me-1"></i>
                  Send Voice
                </>
              )}
            </button>
            <button 
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowPreview(false);
                setAudioBlob(null);
                setRecordingTime(0);
                setIsRecording(false);
                if (onClose) onClose();
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VoiceMessage; 