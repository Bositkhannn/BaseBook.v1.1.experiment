// Authentication module
class AuthModule {
    constructor() {
        this.token = localStorage.getItem('token');
        this.user = null;
        this.API_BASE_URL = window.location.hostname === 'localhost' 
            ? 'http://localhost:5000/api' 
            : 'https://your-production-domain.com/api';
    }

    async init() {
        if (this.token) {
            await this.loadUser();
        }
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Login form
        document.getElementById('login-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        // Register form
        document.getElementById('register-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });

        // Logout button
        document.getElementById('logout-btn')?.addEventListener('click', () => {
            this.logout();
        });

        // Social login buttons
        document.querySelectorAll('.social-login-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const provider = btn.dataset.provider;
                this.socialLogin(provider);
            });
        });
    }

    async login() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const response = await fetch(`${this.API_BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.token = data.token;
                this.user = data.user;
                localStorage.setItem('token', this.token);
                
                this.showNotification('Login successful!', 'success');
                this.updateUI();
                
                // Close modal if open
                document.getElementById('auth-modal')?.classList.remove('active');
                
                // Trigger custom event
                window.dispatchEvent(new CustomEvent('auth:login', { detail: this.user }));
                
                return true;
            } else {
                this.showNotification(data.error || 'Login failed', 'error');
                return false;
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showNotification('Network error', 'error');
            return false;
        }
    }

    async register() {
        const username = document.getElementById('register-username').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;

        // Validation
        if (password.length < 8) {
            this.showNotification('Password must be at least 8 characters', 'error');
            return;
        }

        if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
            this.showNotification('Password must contain letters and numbers', 'error');
            return;
        }

        try {
            const response = await fetch(`${this.API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.token = data.token;
                this.user = data.user;
                localStorage.setItem('token', this.token);
                
                this.showNotification('Registration successful!', 'success');
                this.updateUI();
                
                document.getElementById('auth-modal')?.classList.remove('active');
                
                window.dispatchEvent(new CustomEvent('auth:register', { detail: this.user }));
                
                return true;
            } else {
                this.showNotification(data.error || 'Registration failed', 'error');
                return false;
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showNotification('Network error', 'error');
            return false;
        }
    }

    async socialLogin(provider) {
        // Redirect to OAuth provider
        window.location.href = `${this.API_BASE_URL}/auth/${provider}`;
    }

    logout() {
        this.token = null;
        this.user = null;
        localStorage.removeItem('token');
        
        this.showNotification('Logged out successfully', 'info');
        this.updateUI();
        
        window.dispatchEvent(new CustomEvent('auth:logout'));
    }

    async loadUser() {
        try {
            const response = await fetch(`${this.API_BASE_URL}/auth/me`, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });

            if (response.ok) {
                this.user = await response.json();
                this.updateUI();
                window.dispatchEvent(new CustomEvent('auth:loaded', { detail: this.user }));
            } else {
                this.logout();
            }
        } catch (error) {
            console.error('Failed to load user:', error);
        }
    }

    updateUI() {
        const loggedInElements = document.querySelectorAll('.auth-required');
        const loggedOutElements = document.querySelectorAll('.no-auth');
        const userDisplay = document.getElementById('user-display');
        
        if (this.user) {
            loggedInElements.forEach(el => el.style.display = 'block');
            loggedOutElements.forEach(el => el.style.display = 'none');
            
            if (userDisplay) {
                userDisplay.innerHTML = `
                    <span class="username">${this.user.username}</span>
                    <span class="level">Lv.${this.user.stats.level}</span>
                `;
            }
            
            // Update premium status
            if (this.user.role === 'premium' || this.user.role === 'admin') {
                document.querySelectorAll('.premium-only').forEach(el => {
                    el.style.display = 'block';
                });
            }
        } else {
            loggedInElements.forEach(el => el.style.display = 'none');
            loggedOutElements.forEach(el => el.style.display = 'block');
        }
        
        // Update currency displays
        if (this.user) {
            document.querySelectorAll('.currency-copper').forEach(el => {
                el.textContent = Math.floor(this.user.currency.copper);
            });
            document.querySelectorAll('.currency-silver').forEach(el => {
                el.textContent = this.user.currency.silver;
            });
            document.querySelectorAll('.currency-gold').forEach(el => {
                el.textContent = this.user.currency.gold;
            });
        }
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i data-lucide="${type === 'success' ? 'check-circle' : type === 'error' ? 'alert-circle' : 'info'}" size="18"></i>
            <span>${message}</span>
        `;
        
        document.body.appendChild(notification);
        lucide.createIcons();
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    isAuthenticated() {
        return !!this.token;
    }

    isPremium() {
        return this.user && (this.user.role === 'premium' || this.user.role === 'admin');
    }

    isAdmin() {
        return this.user && this.user.role === 'admin';
    }

    getToken() {
        return this.token;
    }

    getUser() {
        return this.user;
    }
}

// Initialize auth module
const auth = new AuthModule();
auth.init();

// Export for use in other modules
window.auth = auth;