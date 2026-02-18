// Reading module with DRM support
class ReaderModule {
    constructor() {
        this.currentSession = null;
        this.currentBook = null;
        this.startTime = null;
        this.focusScore = 100;
        this.compMultiplier = 1.0;
        this.interactions = [];
        this.scrollPattern = [];
        this.idleTime = 0;
        this.elapsedTime = 0;
        this.wordCount = 0;
        this.pageCount = 0;
        
        this.timers = {
            reading: null,
            idle: null,
            progress: null,
            microCheck: null
        };
        
        this.API_BASE_URL = window.location.hostname === 'localhost' 
            ? 'http://localhost:5000/api' 
            : 'https://your-production-domain.com/api';
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupDRMProtection();
    }

    setupEventListeners() {
        document.getElementById('start-reading-btn')?.addEventListener('click', () => {
            this.startReading();
        });

        document.getElementById('end-reading-btn')?.addEventListener('click', () => {
            this.endReading();
        });

        document.getElementById('end-reading-from-pdf')?.addEventListener('click', () => {
            this.endReading();
        });

        document.getElementById('close-pdf-modal')?.addEventListener('click', () => {
            if (this.currentSession) {
                this.endReading();
            } else {
                document.getElementById('pdf-reader-modal').classList.remove('active');
            }
        });

        // Micro-check
        document.getElementById('submit-micro-check')?.addEventListener('click', () => {
            this.submitMicroCheck();
        });

        document.getElementById('skip-micro-check')?.addEventListener('click', () => {
            this.skipMicroCheck();
        });

        document.getElementById('close-micro-modal')?.addEventListener('click', () => {
            document.getElementById('micro-check-modal').classList.remove('active');
            this.resumeTracking();
        });

        // Track user activity
        document.addEventListener('mousemove', this.debounce(() => this.handleActivity(), 100));
        document.addEventListener('click', () => this.handleActivity());
        document.addEventListener('keydown', () => this.handleActivity());
        document.addEventListener('scroll', () => this.handleScroll(), { passive: true });
    }

    setupDRMProtection() {
        // Disable right-click on PDF viewer
        document.getElementById('pdf-viewer')?.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            return false;
        });

        // Disable keyboard shortcuts for saving/copying
        document.addEventListener('keydown', (e) => {
            if (this.currentSession) {
                // Prevent Ctrl+S, Ctrl+P, Ctrl+C
                if (e.ctrlKey && ['s', 'p', 'c'].includes(e.key.toLowerCase())) {
                    e.preventDefault();
                    this.showNotification('Printing and copying are disabled for DRM-protected content', 'warning');
                }
            }
        });
    }

    async startReading(bookId, bookTitle) {
        if (!window.auth || !window.auth.isAuthenticated()) {
            window.auth.showNotification('Please login to start reading', 'warning');
            return;
        }

        try {
            // Start session
            const response = await fetch(`${this.API_BASE_URL}/reading/start`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${window.auth.getToken()}`
                },
                body: JSON.stringify({
                    bookId,
                    userAgent: navigator.userAgent,
                    ipAddress: await this.getIP()
                })
            });

            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Failed to start session');
            }

            this.currentSession = data.sessionId;
            this.currentBook = bookId;
            this.startTime = Date.now();
            this.elapsedTime = 0;
            this.focusScore = 100;
            this.compMultiplier = 1.0;
            this.wordCount = 0;
            this.pageCount = 0;
            
            // Get book content with DRM
            const contentResponse = await fetch(`${this.API_BASE_URL}/books/${bookId}/content`, {
                headers: { 'Authorization': `Bearer ${window.auth.getToken()}` }
            });
            
            const content = await contentResponse.json();
            
            if (!contentResponse.ok) {
                throw new Error(content.error || 'Failed to load book content');
            }
            
            // Store session key for DRM
            this.sessionKey = content.key;
            this.watermark = content.watermark;
            
            // Open PDF viewer with DRM token
            this.openDRMProtectedViewer(bookTitle, content.url);
            
            // Start tracking
            this.startTracking();
            
            // Update UI
            document.getElementById('start-reading-btn').style.display = 'none';
            document.getElementById('end-reading-btn').style.display = 'flex';
            
            // Hide sample content if showing
            document.getElementById('reading-content').innerHTML = '';
            
            this.showNotification('Reading session started!', 'success');
            
        } catch (error) {
            console.error('Failed to start reading:', error);
            window.auth.showNotification(error.message, 'error');
        }
    }

    openDRMProtectedViewer(bookTitle, pdfUrl) {
        const modal = document.getElementById('pdf-reader-modal');
        const title = document.getElementById('pdf-book-title');
        const viewer = document.getElementById('pdf-viewer');
        
        title.textContent = bookTitle;
        
        // Add DRM token and watermark to URL
        const urlWithDRM = new URL(pdfUrl);
        urlWithDRM.searchParams.append('token', window.auth.getToken());
        urlWithDRM.searchParams.append('watermark', this.watermark);
        urlWithDRM.searchParams.append('session', this.currentSession);
        
        viewer.src = urlWithDRM.toString();
        
        modal.classList.add('active');
        
        // Add DRM overlay with watermark
        this.addWatermarkOverlay();
    }

    addWatermarkOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'drm-watermark';
        overlay.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            background: repeating-linear-gradient(
                45deg,
                transparent,
                transparent 100px,
                rgba(255, 255, 255, 0.02) 100px,
                rgba(255, 255, 255, 0.02) 200px
            );
            z-index: 10;
        `;
        
        // Add user-specific watermark text
        const watermarkText = document.createElement('div');
        watermarkText.style.cssText = `
            position: absolute;
            bottom: 10px;
            right: 10px;
            color: rgba(255, 255, 255, 0.3);
            font-size: 12px;
            transform: rotate(-45deg);
            white-space: nowrap;
        `;
        watermarkText.textContent = `ReadingQuest - ${window.auth.getUser()?.username || 'User'}`;
        
        overlay.appendChild(watermarkText);
        document.getElementById('pdf-reader-modal').appendChild(overlay);
    }

    async getIP() {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            return data.ip;
        } catch {
            return 'unknown';
        }
    }

    startTracking() {
        // Reading timer
        this.timers.reading = setInterval(() => {
            this.elapsedTime++;
            const mins = Math.floor(this.elapsedTime / 60);
            const secs = this.elapsedTime % 60;
            document.getElementById('reading-timer').textContent = 
                `${mins}:${secs.toString().padStart(2, '0')}`;
            
            // Update focus score display
            document.getElementById('focus-value').textContent = Math.floor(this.focusScore) + '%';
            document.getElementById('focus-fill').style.width = this.focusScore + '%';
            
            // Update coins per second
            const coinsPerSec = (this.focusScore / 100) * this.compMultiplier;
            document.getElementById('coins-per-sec').textContent = coinsPerSec.toFixed(1);
            document.getElementById('comp-multiplier').textContent = this.compMultiplier.toFixed(1) + 'x';
            
            // Estimate words read (rough: 250 WPM average)
            if (this.focusScore > 50) {
                this.wordCount += 4; // ~250 WPM / 60
            }
            
            // Estimate pages (rough: 300 words per page)
            this.pageCount = Math.floor(this.wordCount / 300);
        }, 1000);

        // Idle timer
        this.timers.idle = setInterval(() => {
            this.idleTime += 1;
            if (this.idleTime > 30) { // 30 seconds idle
                this.focusScore = Math.max(this.focusScore - 2, 0);
            }
        }, 1000);

        // Progress reporter
        this.timers.progress = setInterval(() => this.sendProgress(), 30000);

        // Schedule micro-checks
        this.scheduleMicroCheck();
    }

    handleActivity() {
        this.idleTime = 0;
        this.focusScore = Math.min(this.focusScore + 1, 100);
        
        this.interactions.push({
            timestamp: Date.now(),
            type: 'activity'
        });
    }

    handleScroll() {
        const now = Date.now();
        const scrollPos = window.scrollY;
        
        if (this.lastScroll) {
            const timeDiff = now - this.lastScroll.time;
            const scrollDiff = Math.abs(scrollPos - this.lastScroll.pos);
            const speed = scrollDiff / timeDiff; // pixels per ms
            
            this.scrollPattern.push({
                timestamp: now,
                position: scrollPos,
                speed: speed * 1000 // pixels per second
            });
            
            // Keep last 100 scroll events
            if (this.scrollPattern.length > 100) {
                this.scrollPattern.shift();
            }
        }
        
        this.lastScroll = { time: now, pos: scrollPos };
        this.handleActivity();
    }

    async sendProgress() {
        if (!this.currentSession) return;

        try {
            const response = await fetch(`${this.API_BASE_URL}/reading/progress/${this.currentSession}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${window.auth.getToken()}`
                },
                body: JSON.stringify({
                    focusScore: this.focusScore,
                    comprehensionMultiplier: this.compMultiplier,
                    interactions: this.interactions.slice(-50),
                    scrollPattern: this.scrollPattern.slice(-50),
                    pagesRead: this.pageCount,
                    wordsRead: this.wordCount,
                    idleTime: this.idleTime
                })
            });

            if (response.ok) {
                const data = await response.json();
                // Update UI with new earnings
                this.updateEarnings(data.copperEarned);
            }

            // Clear sent data
            this.interactions = [];
            
        } catch (error) {
            console.error('Failed to send progress:', error);
        }
    }

    updateEarnings(copperEarned) {
        const copperElement = document.getElementById('copper-count');
        if (copperElement) {
            const current = parseInt(copperElement.textContent) || 0;
            copperElement.textContent = Math.floor(current + copperEarned);
        }
    }

    async endReading() {
        if (!this.currentSession) return;

        try {
            const response = await fetch(`${this.API_BASE_URL}/reading/end/${this.currentSession}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${window.auth.getToken()}` }
            });

            const data = await response.json();

            // Stop all timers
            Object.values(this.timers).forEach(timer => {
                if (timer) clearInterval(timer);
            });
            
            // Close PDF viewer
            document.getElementById('pdf-reader-modal').classList.remove('active');
            document.getElementById('pdf-viewer').src = '';
            
            // Remove watermark overlay
            document.querySelector('.drm-watermark')?.remove();
            
            // Reset UI
            document.getElementById('start-reading-btn').style.display = 'flex';
            document.getElementById('end-reading-btn').style.display = 'none';
            document.getElementById('reading-timer').textContent = '0:00';
            
            // Reset session
            this.currentSession = null;
            this.currentBook = null;
            this.sessionKey = null;
            this.watermark = null;
            
            // Show summary
            if (data.levelUp) {
                this.showNotification(`Level Up! You are now level ${data.newLevel}! 🎉`, 'success');
            } else {
                const minutes = Math.floor(this.elapsedTime / 60);
                this.showNotification(`Reading session ended! You read for ${minutes} minutes.`, 'success');
            }
            
            // Refresh user data
            if (window.auth) {
                await window.auth.loadUser();
            }
            
        } catch (error) {
            console.error('Failed to end reading:', error);
            window.auth.showNotification('Error ending session', 'error');
        }
    }

    scheduleMicroCheck() {
        if (!this.currentSession) return;
        
        const nextCheck = Math.random() * 180000 + 120000; // 2-5 minutes
        
        this.timers.microCheck = setTimeout(() => {
            if (this.currentSession) {
                this.showMicroCheck();
                this.scheduleMicroCheck();
            }
        }, nextCheck);
    }

    showMicroCheck() {
        const prompts = [
            "What was the main idea of the last section you read?",
            "Describe a key concept from the previous pages.",
            "What did you just learn from this book?",
            "Summarize the last paragraph in your own words.",
            "What example or evidence was just provided?",
            "What is the author trying to convey in this section?",
            "How does this connect to what you read earlier?",
            "What questions do you have about this section?"
        ];
        
        const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];
        
        document.getElementById('micro-question-text').textContent = randomPrompt;
        document.getElementById('micro-check-modal').classList.add('active');
        
        // Pause reading timer during micro-check
        clearInterval(this.timers.reading);
        
        // Start micro-check timer (60 second countdown)
        this.startMicroCheckTimer(60);
    }

    startMicroCheckTimer(seconds) {
        const timerDisplay = document.createElement('div');
        timerDisplay.className = 'micro-check-timer';
        timerDisplay.textContent = seconds;
        
        const modal = document.getElementById('micro-check-modal');
        const existingTimer = modal.querySelector('.micro-check-timer');
        if (existingTimer) existingTimer.remove();
        
        modal.querySelector('.modal-content').insertBefore(
            timerDisplay,
            modal.querySelector('.question-text')
        );
        
        const interval = setInterval(() => {
            seconds--;
            timerDisplay.textContent = seconds;
            
            // Update circular progress
            const degrees = (seconds / 60) * 360;
            timerDisplay.style.background = `conic-gradient(var(--accent-primary) ${degrees}deg, var(--bg-tertiary) ${degrees}deg)`;
            
            if (seconds <= 0) {
                clearInterval(interval);
                this.skipMicroCheck();
            }
        }, 1000);
        
        // Store timer to clear later
        this.microCheckTimer = interval;
    }

    async submitMicroCheck() {
        const answer = document.getElementById('micro-answer').value.trim();
        
        if (answer.length < 10) {
            window.auth.showNotification('Please provide a more detailed answer', 'warning');
            return;
        }
        
        // Clear micro-check timer
        if (this.microCheckTimer) {
            clearInterval(this.microCheckTimer);
        }
        
        try {
            const response = await fetch(`${this.API_BASE_URL}/reading/micro-check/${this.currentSession}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${window.auth.getToken()}`
                },
                body: JSON.stringify({
                    answer,
                    isValid: answer.length > 20 // Simple validation
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.compMultiplier = data.newMultiplier;
                this.focusScore = Math.min(this.focusScore + 10, 100);
                window.auth.showNotification(`Good answer! Multiplier: ${data.newMultiplier.toFixed(1)}x`, 'success');
            } else {
                window.auth.showNotification('Answer not accepted', 'error');
            }
            
        } catch (error) {
            console.error('Micro-check error:', error);
            window.auth.showNotification('Error submitting answer', 'error');
        }
        
        document.getElementById('micro-answer').value = '';
        document.getElementById('micro-check-modal').classList.remove('active');
        
        // Resume tracking
        this.resumeTracking();
    }

    skipMicroCheck() {
        if (this.microCheckTimer) {
            clearInterval(this.microCheckTimer);
        }
        
        this.focusScore = Math.max(this.focusScore - 10, 0);
        window.auth.showNotification('Focus -10% for skipping', 'warning');
        
        document.getElementById('micro-answer').value = '';
        document.getElementById('micro-check-modal').classList.remove('active');
        
        // Resume tracking
        this.resumeTracking();
    }

    resumeTracking() {
        // Resume reading timer
        this.timers.reading = setInterval(() => {
            this.elapsedTime++;
            const mins = Math.floor(this.elapsedTime / 60);
            const secs = this.elapsedTime % 60;
            document.getElementById('reading-timer').textContent = 
                `${mins}:${secs.toString().padStart(2, '0')}`;
        }, 1000);
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    showNotification(message, type) {
        if (window.auth) {
            window.auth.showNotification(message, type);
        }
    }

    isReading() {
        return !!this.currentSession;
    }

    getCurrentBook() {
        return this.currentBook;
    }

    getSessionTime() {
        return this.elapsedTime;
    }
}

// Initialize reader module
const reader = new ReaderModule();
window.reader = reader;