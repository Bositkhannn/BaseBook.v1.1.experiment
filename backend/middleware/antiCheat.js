const ReadingSession = require('../models/ReadingSession');

// Anti-cheat validation middleware
const antiCheatMiddleware = async (req, res, next) => {
  try {
    const session = await ReadingSession.findById(req.params.sessionId);
    if (!session) {
      return next();
    }
    
    const { interactions, scrollPattern, focusScore, idleTime } = req.body;
    
    const cheatFlags = [];
    
    // 1. Check for unrealistic reading speed
    if (req.body.wordsRead && req.body.wordsRead > 0) {
      const sessionDuration = (new Date() - session.startTime) / 1000 / 60; // minutes
      const wpm = req.body.wordsRead / sessionDuration;
      
      if (wpm > 800) {
        cheatFlags.push({
          type: 'impossible_speed',
          details: `Reading speed ${Math.round(wpm)} WPM exceeds maximum`
        });
      }
    }
    
    // 2. Check for interaction patterns (bots)
    if (interactions && interactions.length > 10) {
      // Check for perfectly regular intervals
      const timestamps = interactions.map(i => i.timestamp);
      let regularPattern = true;
      let lastDiff = null;
      
      for (let i = 1; i < timestamps.length; i++) {
        const diff = timestamps[i] - timestamps[i - 1];
        if (lastDiff && Math.abs(diff - lastDiff) > 50) { // More than 50ms variation
          regularPattern = false;
          break;
        }
        lastDiff = diff;
      }
      
      if (regularPattern) {
        cheatFlags.push({
          type: 'bot_pattern',
          details: 'Suspiciously regular interaction pattern'
        });
      }
    }
    
    // 3. Check for focus score manipulation
    if (focusScore > 95 && idleTime > 30) {
      cheatFlags.push({
        type: 'focus_inconsistency',
        details: 'High focus despite significant idle time'
      });
    }
    
    // 4. Check scroll patterns
    if (scrollPattern && scrollPattern.length > 5) {
      // Check for constant scroll speed
      const speeds = scrollPattern.map(s => s.speed).filter(s => s > 0);
      const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
      const variance = speeds.reduce((a, b) => a + Math.pow(b - avgSpeed, 2), 0) / speeds.length;
      
      if (variance < 10 && speeds.length > 5) {
        cheatFlags.push({
          type: 'automated_scroll',
          details: 'Scroll speed variation too low'
        });
      }
    }
    
    // 5. Check session duration abuse
    const sessionDuration = (new Date() - session.startTime) / 1000; // seconds
    if (sessionDuration > 12 * 60 * 60) { // 12 hours max
      cheatFlags.push({
        type: 'session_too_long',
        details: 'Session duration exceeds maximum'
      });
    }
    
    // If cheating detected, mark session and adjust rewards
    if (cheatFlags.length > 0) {
      session.suspiciousActivity = true;
      session.cheatFlags.push(...cheatFlags);
      
      // Reduce rewards based on severity
      if (req.body.copperEarned) {
        req.body.copperEarned *= 0.5; // 50% reduction
      }
      
      // Log for admin review
      console.warn(`Cheat detected for user ${req.userId}:`, cheatFlags);
    }
    
    next();
  } catch (error) {
    console.error('Anti-cheat error:', error);
    next(); // Don't block reading on anti-cheat error
  }
};

module.exports = antiCheatMiddleware;