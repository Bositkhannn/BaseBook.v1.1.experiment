// Add authentication handling
class AuthManager {
  constructor() {
    this.token = localStorage.getItem('token');
    this.user = null;
    this.init();
  }
  
  async init() {
    if (this.token) {
      await this.loadUser();
    }
    this.updateUI();
  }
  
  async login(email, password) {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('token', this.token);
        this.updateUI();
        return { success: true };
      } else {
        return { success: false, error: data.error };
      }
    } catch (error) {
      return { success: false, error: 'Network error' };
    }
  }
  
  async register(username, email, password) {
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('token', this.token);
        this.updateUI();
        return { success: true };
      } else {
        return { success: false, error: data.error };
      }
    } catch (error) {
      return { success: false, error: 'Network error' };
    }
  }
  
  logout() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('token');
    this.updateUI();
  }
  
  async loadUser() {
    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      
      if (response.ok) {
        this.user = await response.json();
      } else {
        this.logout();
      }
    } catch (error) {
      console.error('Failed to load user:', error);
    }
  }
  
  updateUI() {
    // Update UI based on auth state
    const authButtons = document.querySelectorAll('.auth-dependent');
    authButtons.forEach(el => {
      if (this.user) {
        el.style.display = 'flex';
      } else {
        el.style.display = 'none';
      }
    });
    
    // Update user info
    if (this.user) {
      document.getElementById('username-display').textContent = this.user.username;
      document.getElementById('user-level').textContent = this.user.stats.level;
      document.getElementById('user-xp').textContent = this.user.stats.xp;
    }
  }
}

// Enhanced reading manager with DRM
class ReadingManager {
  constructor(authManager) {
    this.auth = authManager;
    this.currentSession = null;
    this.socket = io();
    this.init();
  }
  
  async startReading(bookId) {
    try {
      // Start session
      const response = await fetch('/api/reading/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.auth.token}`
        },
        body: JSON.stringify({
          bookId,
          userAgent: navigator.userAgent,
          ipAddress: await this.getIP()
        })
      });
      
      const data = await response.json();
      this.currentSession = data.sessionId;
      
      // Get encrypted content
      const contentResponse = await fetch(`/api/books/${bookId}/content`, {
        headers: { 'Authorization': `Bearer ${this.auth.token}` }
      });
      
      const content = await contentResponse.json();
      
      // Render content with DRM
      this.renderDRMContent(content);
      
      // Join WebSocket room for real-time monitoring
      this.socket.emit('join-session', this.currentSession);
      
      // Start progress tracking
      this.startProgressTracking();
      
    } catch (error) {
      console.error('Failed to start reading:', error);
    }
  }
  
  renderDRMContent(content) {
    const readerElement = document.getElementById('reading-content');
    
    // Decrypt and render content
    // This would involve the session key to decrypt
    readerElement.innerHTML = `
      <div class="drm-content" data-session="${content.sessionId}">
        <div class="watermark">ReadingQuest - ${this.auth.user.username}</div>
        ${this.decryptContent(content.content, content.key)}
      </div>
    `;
    
    // Add click tracking
    readerElement.addEventListener('click', this.trackInteraction.bind(this));
    readerElement.addEventListener('scroll', this.trackScroll.bind(this));
  }
  
  trackInteraction(event) {
    if (!this.currentSession) return;
    
    const interaction = {
      timestamp: Date.now(),
      type: event.type,
      value: event.type === 'scroll' ? event.target.scrollTop : 1
    };
    
    // Send to server via WebSocket for real-time validation
    this.socket.emit('reading-activity', {
      sessionId: this.currentSession,
      interaction
    });
    
    // Batch for periodic updates
    this.interactions.push(interaction);
  }
  
  trackScroll() {
    // Track scroll speed and pattern
    const now = Date.now();
    const scrollPos = document.getElementById('reading-content').scrollTop;
    
    if (this.lastScroll) {
      const timeDiff = now - this.lastScroll.time;
      const scrollDiff = Math.abs(scrollPos - this.lastScroll.pos);
      const speed = scrollDiff / timeDiff; // pixels per ms
      
      this.scrollPattern.push({
        timestamp: now,
        position: scrollPos,
        speed: speed * 1000 // pixels per second
      });
    }
    
    this.lastScroll = { time: now, pos: scrollPos };
  }
  
  async sendProgress() {
    if (!this.currentSession || !this.auth.token) return;
    
    try {
      await fetch(`/api/reading/progress/${this.currentSession}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.auth.token}`
        },
        body: JSON.stringify({
          focusScore: this.focusScore,
          comprehensionMultiplier: this.compMultiplier,
          interactions: this.interactions.slice(-50),
          scrollPattern: this.scrollPattern.slice(-100),
          pagesRead: this.pagesRead,
          wordsRead: this.wordsRead,
          idleTime: this.idleTime
        })
      });
      
      // Clear sent data
      this.interactions = [];
      this.scrollPattern = [];
      
    } catch (error) {
      console.error('Failed to send progress:', error);
    }
  }
}

// Shop manager
class ShopManager {
  constructor(authManager) {
    this.auth = authManager;
  }
  
  async loadItems(category = null) {
    try {
      const url = category 
        ? `/api/shop/items?category=${category}`
        : '/api/shop/items';
      
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${this.auth.token}` }
      });
      
      const items = await response.json();
      this.renderItems(items);
    } catch (error) {
      console.error('Failed to load shop items:', error);
    }
  }
  
  renderItems(items) {
    const container = document.getElementById('shop-items');
    
    container.innerHTML = items.map(item => `
      <div class="shop-card ${item.canAfford ? 'affordable' : 'unaffordable'}">
        <img src="${item.imageUrl}" alt="${item.name}">
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <div class="price">
          ${item.price.copper > 0 ? `<span>${item.price.copper}🟤</span>` : ''}
          ${item.price.silver > 0 ? `<span>${item.price.silver}⚪</span>` : ''}
          ${item.price.gold > 0 ? `<span>${item.price.gold}🟡</span>` : ''}
        </div>
        ${item.requiredLevel > 1 ? 
          `<div class="requirement">Level ${item.requiredLevel}+</div>` : ''}
        <button 
          onclick="shopManager.purchase('${item._id}')"
          ${!item.canAfford ? 'disabled' : ''}>
          Purchase
        </button>
      </div>
    `).join('');
  }
  
  async purchase(itemId) {
    try {
      const response = await fetch(`/api/shop/purchase/${itemId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${this.auth.token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        alert('Purchase successful!');
        this.loadItems(); // Refresh shop
        // Update currency display
      } else {
        const error = await response.json();
        alert(error.error);
      }
    } catch (error) {
      console.error('Purchase failed:', error);
    }
  }
}

// Initialize
const authManager = new AuthManager();
const readingManager = new ReadingManager(authManager);
const shopManager = new ShopManager(authManager);

// Add login modal to HTML
function showLoginModal() {
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.innerHTML = `
    <div class="modal-content">
      <h2>Login to ReadingQuest</h2>
      <form id="login-form">
        <input type="email" id="login-email" placeholder="Email" required>
        <input type="password" id="login-password" placeholder="Password" required>
        <button type="submit">Login</button>
      </form>
      <p>Don't have an account? <a href="#" onclick="showRegisterModal()">Register</a></p>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    const result = await authManager.login(email, password);
    if (result.success) {
      modal.remove();
    } else {
      alert(result.error);
    }
  });
}