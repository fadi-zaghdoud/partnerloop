// This file contains an emergency notification sound embedded as base64
// The sound will be saved to disk when the application starts
// This ensures there's always a notification sound available

// Wait for document to be ready
document.addEventListener('DOMContentLoaded', () => {
  try {
    console.log('Setting up emergency notification sound');
    
    // Base64-encoded minimal notification sound (MP3)
    const base64Sound = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tAwAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAAElgC1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAUHAAAAAAAAAASWhO3BzwAAAAAAAAAAAAAAAAAAAP/7UMQAAAesTXWUEQAB0jWqHPMAAQANk2mUxoRjGl3N9MiJghEwmJEyAgwEAQiMYRvSsQE3O3/f9AgIOw7D+X/y8MAHAA8XdEPQ9D/L/5f6bBQKL+X2QZCP//y/y8P6wSEJP/L/5c/rBwYQkIf+X3UaMsC3/l///l/1CAgZCBv/y4Z4SCg/4eBrP//Ly59g4OP//y/BwEDKFDfmvDoYDAVH/L6BUJBw//6ZlgQOCQX8vAaBQQE//8uBQEDgQN///L///KGQgIZ/y////xgAB//tQxCMAByRrVDnmAAgkUO7LPK+RNAqIwPDAQBggEDRmAQwIigCF1C3KxDQps300R0Oj1/QZgACoF2fCT8VEmjGHUAYhCnKwAKhKvy0GA4HiDIIpfKCigyKAD8IEn6UxAcGvAAAA4YKwJ2bMKKNbjCZbVdfaZQGCqiahhdHKYTCafW+Mz0xLuVBgDBwjJkDhEtCpqrpROJp9b4FhVq1DByJzmHRNRJKG7ftSLK9UGCxUHQAaLkUbLeydCxAV0LSo8ERAN8EDhQVDgMHFxCZzMwLTQ5JDASMgM//7UMQ5gAmSHU4Z5gAA4wVrvvPHuEEBA4LggKDwkXU4ihck1c0sEQYJDKRTEFNRTMuOTkuNaqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';
    
    // Create a blob from the base64 data
    const byteCharacters = atob(base64Sound.split(',')[1]);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'audio/mp3' });
    
    // Create an object URL for the blob
    const objectUrl = URL.createObjectURL(blob);
    
    // Create a download link and trigger it to save the file
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'notification.mp3';
    
    // Store the object URL for direct use in case the file doesn't get downloaded
    window.emergencyNotificationSound = objectUrl;
    
    console.log('Emergency notification sound ready');
  } catch (error) {
    console.error('Failed to setup emergency notification sound:', error);
  }
});
