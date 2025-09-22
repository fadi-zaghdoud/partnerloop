// Ultra simple notification sound player (since it works in HTML)
const playNotificationSound = () => {
  console.log('⏺️ Playing notification sound - DIRECT METHOD');
  
  // Create a static audio element that we can reuse
  const soundUrl = window.location.origin + '/sounds/notification.mp3';
  console.log('🔊 Full sound URL:', soundUrl);
  
  // Create and play in the most direct way possible
  try {
    const audio = new Audio(soundUrl);
    audio.volume = 1.0;
    
    // Play directly - this worked in the HTML test
    audio.play()
      .then(() => console.log('✅ Sound played successfully'))
      .catch(err => console.error('❌ Sound play error:', err));
  } catch (err) {
    console.error('❌ Sound creation error:', err);
  }
};

// Simple check function to make sure notification audio works
const checkAudioWorks = () => {
  try {
    // Verify the file exists by trying to load it
    const soundUrl = `${process.env.PUBLIC_URL || ''}/sounds/notification.mp3`;
    const xhr = new XMLHttpRequest();
    
    xhr.open('HEAD', soundUrl, true);
    xhr.onload = function() {
      if (xhr.status >= 200 && xhr.status < 300) {
        console.log('✅ Notification sound file verified at:', soundUrl);
      } else {
        console.error('❌ Notification sound file not found at:', soundUrl, 'Status:', xhr.status);
      }
    };
    xhr.onerror = function() {
      console.error('❌ Error checking notification sound file');
    };
    xhr.send();
  } catch (error) {
    console.error('❌ Error during sound file check:', error);
  }
};

// Run a check when this module loads
setTimeout(checkAudioWorks, 2000);

export default playNotificationSound;
