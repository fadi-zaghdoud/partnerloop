/**
 * ICS Parser Utility
 * 
 * This utility handles parsing and generating ICS (iCalendar) format files
 */
const { DateTime } = require('luxon');

/**
 * Parse ICS data into event objects
 * 
 * @param {String} icsData - ICS format data
 * @returns {Array} - Array of parsed events
 */
exports.parseICS = (icsData) => {
  try {
    const events = [];
    
    // Simple state machine for parsing
    let inEvent = false;
    let currentEvent = null;
    
    // Split by lines and process
    const lines = icsData.split(/\r\n|\n|\r/);
    
    for (let line of lines) {
      line = line.trim();
      
      // Check for event boundaries
      if (line === 'BEGIN:VEVENT') {
        inEvent = true;
        currentEvent = {};
        continue;
      }
      
      if (line === 'END:VEVENT') {
        inEvent = false;
        if (currentEvent.start && currentEvent.summary) {
          events.push(currentEvent);
        }
        continue;
      }
      
      // Skip if not in an event
      if (!inEvent) continue;
      
      // Parse event properties
      const [key, ...values] = line.split(':');
      const value = values.join(':'); // Handle colons in the value
      
      switch (key) {
        case 'UID':
          currentEvent.uid = value;
          break;
        case 'SUMMARY':
          currentEvent.summary = value;
          break;
        case 'DESCRIPTION':
          currentEvent.description = value;
          break;
        case 'LOCATION':
          currentEvent.location = value;
          break;
        case 'DTSTART':
          currentEvent.start = parseIcsDate(value);
          break;
        case 'DTEND':
          currentEvent.end = parseIcsDate(value);
          break;
        case 'RRULE':
          currentEvent.rrule = value;
          currentEvent.isRecurring = true;
          break;
        case 'CATEGORIES':
          currentEvent.categories = value.split(',').map(cat => cat.trim());
          break;
        case 'STATUS':
          currentEvent.status = value.toUpperCase();
          break;
        case 'TRANSP':
          currentEvent.transparency = value;
          break;
      }
    }
    
    return events;
  } catch (error) {
    console.error('Error parsing ICS data:', error);
    return [];
  }
};

/**
 * Generate ICS format data from events
 * 
 * @param {Array} events - Array of CalendarEvent documents
 * @param {Object} calendar - Calendar document
 * @returns {String} - ICS format data
 */
exports.generateICS = (events, calendar) => {
  try {
    let icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PartnerLoop//Calendar Module//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${calendar.name}`,
      `X-WR-CALDESC:${calendar.description || ''}`
    ];
    
    // Add events
    events.forEach(event => {
      icsContent = icsContent.concat([
        'BEGIN:VEVENT',
        `UID:${event._id.toString()}`,
        `DTSTAMP:${formatIcsDate(new Date())}`,
        `DTSTART:${formatIcsDate(event.startTime)}`,
        `DTEND:${formatIcsDate(event.endTime)}`,
        `SUMMARY:${event.title}`,
        event.description ? `DESCRIPTION:${event.description.replace(/\\|;|,/g, match => `\\${match}`)}` : '',
        event.location ? `LOCATION:${event.location.replace(/\\|;|,/g, match => `\\${match}`)}` : ''
      ]);
      
      // Add attendees
      event.attendees.forEach(attendee => {
        if (attendee.user && attendee.user.email) {
          let partstat = 'NEEDS-ACTION';
          switch (attendee.status) {
            case 'ACCEPTED': partstat = 'ACCEPTED'; break;
            case 'DECLINED': partstat = 'DECLINED'; break;
            case 'TENTATIVE': partstat = 'TENTATIVE'; break;
            default: partstat = 'NEEDS-ACTION';
          }
          
          icsContent.push(`ATTENDEE;CN=${attendee.user.name || attendee.user.email};PARTSTAT=${partstat}:mailto:${attendee.user.email}`);
        }
      });
      
      // Add organizer
      if (event.organizer && event.organizer.email) {
        icsContent.push(`ORGANIZER;CN=${event.organizer.name || event.organizer.email}:mailto:${event.organizer.email}`);
      }
      
      // Add recurrence rule if applicable
      if (event.isRecurring && event.rrule) {
        icsContent.push(`RRULE:${event.rrule}`);
      }
      
      // Add event status
      let status = 'CONFIRMED';
      if (event.status === 'CANCELLED') status = 'CANCELLED';
      icsContent.push(`STATUS:${status}`);
      
      // End event
      icsContent.push('END:VEVENT');
    });
    
    // Close calendar
    icsContent.push('END:VCALENDAR');
    
    return icsContent.filter(line => line).join('\r\n');
  } catch (error) {
    console.error('Error generating ICS data:', error);
    return '';
  }
};

/**
 * Parse date from ICS format
 * 
 * @param {String} icsDate - Date in ICS format
 * @returns {Date} - JavaScript Date object
 */
function parseIcsDate(icsDate) {
  try {
    // Handle dates with timezone
    if (icsDate.includes('T') && icsDate.includes('Z')) {
      return new Date(Date.UTC(
        parseInt(icsDate.substr(0, 4), 10),
        parseInt(icsDate.substr(4, 2), 10) - 1,
        parseInt(icsDate.substr(6, 2), 10),
        parseInt(icsDate.substr(9, 2), 10),
        parseInt(icsDate.substr(11, 2), 10),
        parseInt(icsDate.substr(13, 2), 10)
      ));
    }
    
    // Handle dates with time but no timezone
    if (icsDate.includes('T')) {
      return new Date(
        parseInt(icsDate.substr(0, 4), 10),
        parseInt(icsDate.substr(4, 2), 10) - 1,
        parseInt(icsDate.substr(6, 2), 10),
        parseInt(icsDate.substr(9, 2), 10),
        parseInt(icsDate.substr(11, 2), 10),
        parseInt(icsDate.substr(13, 2), 10)
      );
    }
    
    // Handle date only
    return new Date(
      parseInt(icsDate.substr(0, 4), 10),
      parseInt(icsDate.substr(4, 2), 10) - 1,
      parseInt(icsDate.substr(6, 2), 10)
    );
  } catch (error) {
    console.error('Error parsing ICS date:', error, icsDate);
    return new Date();
  }
}

/**
 * Format date to ICS format
 * 
 * @param {Date} date - JavaScript Date object
 * @returns {String} - Date in ICS format
 */
function formatIcsDate(date) {
  return DateTime.fromJSDate(date).toUTC().toFormat('yyyyMMdd\'T\'HHmmss\'Z\'');
}

module.exports = exports;