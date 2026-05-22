// Saved Diet Plans JavaScript
class SavedDietPlans {
    constructor() {
        this.dietPlans = [];
        this.filteredPlans = [];
        this.currentFilter = 'all';
        
        this.searchInput = document.getElementById('searchInput');
        this.filterButtons = document.querySelectorAll('.filter-btn');
        this.dietPlansGrid = document.getElementById('dietPlansGrid');
        this.emptyState = document.getElementById('emptyState');
        this.modal = document.getElementById('dietPlanModal');
        this.modalTitle = document.getElementById('modalTitle');
        this.modalBody = document.getElementById('modalBody');
        this.modalClose = document.getElementById('modalClose');
        
        this.initializeEventListeners();
        this.loadDietPlans();
    }

    initializeEventListeners() {
        // Search functionality
        this.searchInput.addEventListener('input', () => this.filterPlans());
        
        // Filter buttons
        this.filterButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.filterButtons.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentFilter = e.target.dataset.filter;
                this.filterPlans();
            });
        });
        
        // Modal close
        this.modalClose.addEventListener('click', () => this.closeModal());
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });
    }

    async loadDietPlans() {
        try {
            // Load from localStorage first
            const savedPlans = localStorage.getItem('savedDietPlans');
            if (savedPlans) {
                this.dietPlans = JSON.parse(savedPlans);
            }
            
            // Also try to load from backend
            try {
                const response = await fetch('http://localhost:5000/saved-diet-plans');
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && data.dietPlans) {
                        this.dietPlans = data.dietPlans;
                        this.saveToLocalStorage();
                    }
                }
            } catch (error) {
                console.log('Backend not available, using localStorage');
            }
            
            this.filterPlans();
        } catch (error) {
            console.error('Error loading diet plans:', error);
            this.showEmptyState();
        }
    }

    saveToLocalStorage() {
        localStorage.setItem('savedDietPlans', JSON.stringify(this.dietPlans));
    }

    filterPlans() {
        const searchTerm = this.searchInput.value.toLowerCase();
        
        this.filteredPlans = this.dietPlans.filter(plan => {
            const matchesSearch = plan.query.toLowerCase().includes(searchTerm) ||
                                plan.response.toLowerCase().includes(searchTerm);
            
            const matchesFilter = this.currentFilter === 'all' || 
                                plan.category === this.currentFilter;
            
            return matchesSearch && matchesFilter;
        });
        
        this.renderPlans();
    }

    renderPlans() {
        if (this.filteredPlans.length === 0) {
            this.showEmptyState();
            return;
        }
        
        this.emptyState.style.display = 'none';
        this.dietPlansGrid.innerHTML = this.filteredPlans.map(plan => `
            <div class="diet-plan-card" data-plan-id="${plan.id}">
                <div class="plan-header">
                    <div class="plan-category">${this.getCategoryIcon(plan.category)} ${this.getCategoryName(plan.category)}</div>
                    <div class="plan-date">${new Date(plan.createdAt).toLocaleDateString()}</div>
                </div>
                <div class="plan-query">
                    <strong>Query:</strong> ${plan.query}
                </div>
                <div class="plan-preview">
                    <div class="meal-preview">
                        <span class="meal-icon">🍳</span>
                        <span class="meal-text">${plan.dietPlan.breakfast.substring(0, 50)}...</span>
                    </div>
                    <div class="meal-preview">
                        <span class="meal-icon">🥗</span>
                        <span class="meal-text">${plan.dietPlan.lunch.substring(0, 50)}...</span>
                    </div>
                </div>
                <div class="plan-actions">
                    <button class="view-btn" onclick="savedDietPlans.viewPlan('${plan.id}')">View Details</button>
                    <button class="delete-btn" onclick="savedDietPlans.deletePlan('${plan.id}')">Delete</button>
                </div>
            </div>
        `).join('');
    }

    getCategoryIcon(category) {
        const icons = {
            'typhoid': '🏥',
            'weight': '⚖️',
            'diabetes': '🩸',
            'general': '💚'
        };
        return icons[category] || '💚';
    }

    getCategoryName(category) {
        const names = {
            'typhoid': 'Typhoid Recovery',
            'weight': 'Weight Loss',
            'diabetes': 'Diabetes Management',
            'general': 'General Health'
        };
        return names[category] || 'General Health';
    }

    viewPlan(planId) {
        const plan = this.dietPlans.find(p => p.id === planId);
        if (!plan) return;
        
        this.modalTitle.textContent = `${this.getCategoryName(plan.category)} Diet Plan`;
        this.modalBody.innerHTML = `
            <div class="modal-diet-plan">
                <div class="plan-query-section">
                    <h3>Original Query</h3>
                    <p>${plan.query}</p>
                </div>
                
                <div class="plan-response-section">
                    <h3>AI Response</h3>
                    <p>${plan.response}</p>
                </div>
                
                <div class="meal-plan-section">
                    <h3>Daily Meal Plan</h3>
                    <div class="meal-details">
                        <div class="meal-item">
                            <div class="meal-header">
                                <span class="meal-icon">🍳</span>
                                <span class="meal-title">Breakfast</span>
                                <span class="meal-time">(8:00 AM)</span>
                            </div>
                            <div class="meal-description">${plan.dietPlan.breakfast}</div>
                        </div>
                        
                        <div class="meal-item">
                            <div class="meal-header">
                                <span class="meal-icon">🥗</span>
                                <span class="meal-title">Lunch</span>
                                <span class="meal-time">(1:00 PM)</span>
                            </div>
                            <div class="meal-description">${plan.dietPlan.lunch}</div>
                        </div>
                        
                        <div class="meal-item">
                            <div class="meal-header">
                                <span class="meal-icon">🍎</span>
                                <span class="meal-title">Snack</span>
                                <span class="meal-time">(4:00 PM)</span>
                            </div>
                            <div class="meal-description">${plan.dietPlan.snack}</div>
                        </div>
                        
                        <div class="meal-item">
                            <div class="meal-header">
                                <span class="meal-icon">🍽️</span>
                                <span class="meal-title">Dinner</span>
                                <span class="meal-time">(7:00 PM)</span>
                            </div>
                            <div class="meal-description">${plan.dietPlan.dinner}</div>
                        </div>
                    </div>
                    
                    <div class="nutrition-info">
                        <h4>Nutritional Information</h4>
                        <p>${plan.dietPlan.nutrition}</p>
                    </div>
                </div>
                
                <div class="tips-section">
                    <h3>Wellness Tips</h3>
                    <div class="tips-grid">
                        ${plan.tips.map(tip => `
                            <div class="tip-card">
                                <div class="tip-category">${tip.category}</div>
                                <div class="tip-content">${tip.content}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="plan-meta">
                    <p><strong>Created:</strong> ${new Date(plan.createdAt).toLocaleString()}</p>
                </div>
            </div>
        `;
        
        this.modal.style.display = 'flex';
    }

    deletePlan(planId) {
        if (confirm('Are you sure you want to delete this diet plan?')) {
            this.dietPlans = this.dietPlans.filter(p => p.id !== planId);
            this.saveToLocalStorage();
            this.filterPlans();
        }
    }

    closeModal() {
        this.modal.style.display = 'none';
    }

    showEmptyState() {
        this.dietPlansGrid.innerHTML = '';
        this.emptyState.style.display = 'flex';
    }

    // Method to add a new diet plan (called from diet bot)
    static addDietPlan(query, response, dietPlan, tips) {
        const newPlan = {
            id: Date.now().toString(),
            query: query,
            response: response,
            dietPlan: dietPlan,
            tips: tips,
            category: this.determineCategory(query),
            createdAt: new Date().toISOString()
        };
        
        // Add to localStorage
        const savedPlans = JSON.parse(localStorage.getItem('savedDietPlans') || '[]');
        savedPlans.unshift(newPlan);
        localStorage.setItem('savedDietPlans', JSON.stringify(savedPlans));
        
        // Try to save to backend
        fetch('http://localhost:5000/save-diet-plan', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(newPlan)
        }).catch(error => {
            console.log('Backend not available, saved locally');
        });
    }

    static determineCategory(query) {
        const lowerQuery = query.toLowerCase();
        if (lowerQuery.includes('typhoid')) return 'typhoid';
        if (lowerQuery.includes('weight') || lowerQuery.includes('lose')) return 'weight';
        if (lowerQuery.includes('diabet') || lowerQuery.includes('sugar')) return 'diabetes';
        return 'general';
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.savedDietPlans = new SavedDietPlans();
});
