import React, { useEffect, useRef } from 'react';

const JitsiMeetFrame = ({ roomName, displayName, onEnd, userType }) => {
  const jitsiContainerRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    // Clean up previous Jitsi instance
    if (apiRef.current) {
      apiRef.current.dispose();
    }

    // Dynamically load Jitsi script if not already loaded
    const loadJitsiScript = () => {
      return new Promise((resolve) => {
        if (window.JitsiMeetExternalAPI) {
          resolve();
        } else {
          const script = document.createElement('script');
          script.src = 'https://meet.jit.si/external_api.js';
          script.async = true;
          script.onload = resolve;
          document.body.appendChild(script);
        }
      });
    };

    loadJitsiScript().then(() => {
      const domain = 'meet.jit.si';
      const options = {
        roomName,
        parentNode: jitsiContainerRef.current,
        userInfo: { displayName },
        configOverwrite: {},
        interfaceConfigOverwrite: {},
        width: '100%',
        height: 600,
      };
      apiRef.current = new window.JitsiMeetExternalAPI(domain, options);

      // Listen for hangup event
      apiRef.current.addListener('videoConferenceLeft', () => {
        if (userType === 'ADMIN' && typeof onEnd === 'function') {
          onEnd();
        }
      });
    });

    return () => {
      if (apiRef.current) {
        apiRef.current.dispose();
      }
    };
  }, [roomName, displayName, onEnd, userType]);

  return <div ref={jitsiContainerRef} style={{ width: '100%', height: 600 }} />;
};

export default JitsiMeetFrame;
