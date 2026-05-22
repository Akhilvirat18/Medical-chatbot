/**
 * auth.js
 * Comprehensive authentication logic for the HealthMind AI frontend.
 */

const Auth = {
    // API Base URL
    API_URL: '',

    /**
     * Check if a user is currently logged in.
     * @returns {boolean}
     */
    isLoggedIn: function() {
        const token = localStorage.getItem('token');
        const user = localStorage.getItem('user');
        return !!(token && user);
    },

    /**
     * Get the current user info.
     * @returns {Object|null}
     */
    getUser: function() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    },

    /**
     * Get the current auth token.
     * @returns {string|null}
     */
    getToken: function() {
        return localStorage.getItem('token');
    },

    /**
     * Log the user out and redirect to login page.
     */
    logout: function() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    },

    /**
     * Protect a page: redirect to login if not authenticated.
     */
    protectPage: function() {
        const publicPages = ['login.html', 'signup.html'];
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';

        if (!this.isLoggedIn() && !publicPages.includes(currentPage)) {
            console.log('User not authenticated. Redirecting to login...');
            window.location.href = 'login.html';
        } else if (this.isLoggedIn() && publicPages.includes(currentPage)) {
            // Already logged in, don't show login/signup
            window.location.href = 'frontpage.html';
        }
    },

    /**
     * Update the UI based on auth state (e.g., showing user name and logout button).
     */
    updateUI: function() {
        const user = this.getUser();
        if (user) {
            // Find or create a user section in the navbar
            const navItems = document.querySelector('.nav-items');
            if (navItems) {
                // Check if user info already exists to avoid duplicates
                if (!document.getElementById('nav-user-info')) {
                    const userDiv = document.createElement('div');
                    userDiv.id = 'nav-user-info';
                    userDiv.className = 'nav-user-section';
                    userDiv.style.marginLeft = '1rem';
                    userDiv.style.display = 'flex';
                    userDiv.style.alignItems = 'center';
                    userDiv.style.gap = '0.75rem';
                    userDiv.style.paddingLeft = '1rem';
                    userDiv.style.borderLeft = '1px solid #e5e7eb';

                    userDiv.innerHTML = `
                        <span style="font-size: 0.875rem; font-weight: 600; color: #374151;">${user.username}</span>
                        <button onclick="Auth.logout()" style="background: #f3f4f6; border: none; padding: 0.5rem 0.75rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; color: #ef4444; cursor: pointer;">
                            Logout
                        </button>
                    `;
                    navItems.appendChild(userDiv);
                }
            }

            // Also check headers for frontpage.html which uses a different structure
            const mainNav = document.querySelector('header nav');
            if (mainNav && !document.getElementById('nav-user-info-alt')) {
                 const userSpan = document.createElement('div');
                 userSpan.id = 'nav-user-info-alt';
                 userSpan.style.display = 'flex';
                 userSpan.style.alignItems = 'center';
                 userSpan.style.gap = '1rem';
                 userSpan.style.marginLeft = '1rem';
                 userSpan.style.paddingLeft = '1rem';
                 userSpan.style.borderLeft = '1px solid #e5e7eb';

                 userSpan.innerHTML = `
                    <span style="font-size: 0.9rem; font-weight: 600;">${user.username}</span>
                    <a href="#" onclick="Auth.logout()" class="nav-item" style="color: #ef4444;">
                        <i class="fa-solid fa-sign-out-alt"></i>
                        <span>Logout</span>
                    </a>
                 `;
                 mainNav.appendChild(userSpan);
            }
        }
    }
};

// Auto-run protection and UI updates
document.addEventListener('DOMContentLoaded', () => {
    Auth.protectPage();
    Auth.updateUI();
});
