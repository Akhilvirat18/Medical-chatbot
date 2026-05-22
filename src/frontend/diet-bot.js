// Diet Bot JavaScript
class DietBot {
    constructor() {
        this.chatInput = document.getElementById('chatInput');
        this.sendButton = document.getElementById('sendButton');
        this.chatMessages = document.getElementById('chatMessages');
        this.dietPlanContent = document.getElementById('dietPlanContent');
        this.tipsContent = document.getElementById('tipsContent');
        this.dietPlanActions = document.getElementById('dietPlanActions');
        this.saveDietBtn = document.getElementById('saveDietBtn');
        
        this.currentDietPlan = null;
        this.currentQuery = null;
        this.currentResponse = null;
        this.currentTips = null;
        
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        this.saveDietBtn.addEventListener('click', () => this.saveCurrentDietPlan());
    }

    async sendMessage() {
        const message = this.chatInput.value.trim();
        if (!message) return;

        // Add user message to chat
        this.addMessage(message, 'user');
        this.chatInput.value = '';
        this.sendButton.disabled = true;

        // Show loading state
        const loadingId = this.addLoadingMessage();

        try {
            // Send to backend for Gemini processing
            const response = await fetch('http://localhost:5000/diet-advice', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: message })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            
            // Remove loading message
            this.removeLoadingMessage(loadingId);
            
            // Add bot response
            this.addMessage(data.response, 'bot');
            
            // Store current diet plan data
            this.currentQuery = message;
            this.currentResponse = data.response;
            this.currentDietPlan = data.dietPlan;
            this.currentTips = data.tips;
            
            // Update diet plan if provided
            if (data.dietPlan) {
                this.updateDietPlan(data.dietPlan);
                this.showSaveButton();
            }
            
            // Update tips if provided
            if (data.tips) {
                this.updateTips(data.tips);
            }

        } catch (error) {
            console.error('Error sending message:', error);
            this.removeLoadingMessage(loadingId);
            this.addMessage('Sorry, I encountered an error. Please try again.', 'bot');
        } finally {
            this.sendButton.disabled = false;
        }
    }

    addMessage(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = content;
        
        messageDiv.appendChild(contentDiv);
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    addLoadingMessage() {
        const loadingId = 'loading-' + Date.now();
        const messageDiv = document.createElement('div');
        messageDiv.id = loadingId;
        messageDiv.className = 'message bot-message';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content loading';
        contentDiv.innerHTML = `
            <span>AI is thinking</span>
            <div class="loading-dots">
                <div class="loading-dot"></div>
                <div class="loading-dot"></div>
                <div class="loading-dot"></div>
            </div>
        `;
        
        messageDiv.appendChild(contentDiv);
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        
        return loadingId;
    }

    removeLoadingMessage(loadingId) {
        const loadingElement = document.getElementById(loadingId);
        if (loadingElement) {
            loadingElement.remove();
        }
    }

    updateDietPlan(dietPlan) {
        this.dietPlanContent.innerHTML = `
            <div class="diet-plan">
                <div class="meal-section">
                    <div class="meal-title">
                        <span>🍳</span>
                        <span>Breakfast</span>
                        <span class="meal-time">(8:00 AM)</span>
                    </div>
                    <div class="meal-description">${dietPlan.breakfast || 'Oatmeal with banana, almonds, and honey'}</div>
                </div>
                
                <div class="meal-section">
                    <div class="meal-title">
                        <span>🥗</span>
                        <span>Lunch</span>
                        <span class="meal-time">(1:00 PM)</span>
                    </div>
                    <div class="meal-description">${dietPlan.lunch || 'Grilled chicken salad with quinoa and vegetables'}</div>
                </div>
                
                <div class="meal-section">
                    <div class="meal-title">
                        <span>🍎</span>
                        <span>Snack</span>
                        <span class="meal-time">(4:00 PM)</span>
                    </div>
                    <div class="meal-description">${dietPlan.snack || 'Greek yogurt with berries'}</div>
                </div>
                
                <div class="meal-section">
                    <div class="meal-title">
                        <span>🍽️</span>
                        <span>Dinner</span>
                        <span class="meal-time">(7:00 PM)</span>
                    </div>
                    <div class="meal-description">${dietPlan.dinner || 'Baked salmon with steamed broccoli and brown rice'}</div>
                </div>
                
                <div class="nutrition-info">
                    <strong>Nutritional Balance:</strong><br>
                    ${dietPlan.nutrition || 'Total: ~1800 calories | Protein: 25% | Carbs: 45% | Fats: 30%'}
                </div>
            </div>
        `;
    }

    updateTips(tips) {
        if (Array.isArray(tips) && tips.length > 0) {
            this.tipsContent.innerHTML = `
                <div class="tips-grid">
                    ${tips.map(tip => `
                        <div class="tip-card">
                            <div class="tip-category">${tip.category || 'Wellness'}</div>
                            <div class="tip-content">${tip.content}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (typeof tips === 'string') {
            this.tipsContent.innerHTML = `
                <div class="tip-card">
                    <div class="tip-category">AI Recommendation</div>
                    <div class="tip-content">${tips}</div>
                </div>
            `;
        }
    }

    async saveDietPlan(query, response, dietPlan, tips) {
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
        try {
            const response = await fetch('http://localhost:5000/save-diet-plan', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(newPlan)
            });
            
            if (response.ok) {
                console.log('Diet plan saved to backend successfully!');
            } else {
                console.log('Backend save failed, but saved locally');
            }
        } catch (error) {
            console.log('Backend not available, saved locally');
        }

        console.log('Diet plan saved successfully!');
        return newPlan;
    }

    determineCategory(query) {
        const lowerQuery = query.toLowerCase();
        if (lowerQuery.includes('typhoid')) return 'typhoid';
        if (lowerQuery.includes('weight') || lowerQuery.includes('lose')) return 'weight';
        if (lowerQuery.includes('diabet') || lowerQuery.includes('sugar')) return 'diabetes';
        return 'general';
    }

    showSaveButton() {
        this.dietPlanActions.style.display = 'flex';
        this.saveDietBtn.disabled = false;
        this.saveDietBtn.classList.remove('saved');
        this.saveDietBtn.innerHTML = `
            <svg class="save-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h1.586a1 1 0 01.707.293l1.414 1.414a1 1 0 00.707.293H19a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"/>
            </svg>
            Save Diet Plan
        `;
    }

    hideSaveButton() {
        this.dietPlanActions.style.display = 'none';
    }

    async saveCurrentDietPlan() {
        if (!this.currentDietPlan || !this.currentTips) {
            alert('No diet plan to save!');
            return;
        }

        this.saveDietBtn.disabled = true;
        this.saveDietBtn.innerHTML = `
            <svg class="save-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            Saving...
        `;

        try {
            await this.saveDietPlan(this.currentQuery, this.currentResponse, this.currentDietPlan, this.currentTips);
            
            // Show success state
            this.saveDietBtn.classList.add('saved');
            this.saveDietBtn.innerHTML = `
                <svg class="save-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                </svg>
                Saved!
            `;
            
            // Reset after 3 seconds
            setTimeout(() => {
                this.saveDietBtn.disabled = false;
                this.saveDietBtn.classList.remove('saved');
                this.saveDietBtn.innerHTML = `
                    <svg class="save-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h1.586a1 1 0 01.707.293l1.414 1.414a1 1 0 00.707.293H19a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"/>
                    </svg>
                    Save Diet Plan
                `;
            }, 3000);
            
        } catch (error) {
            console.error('Error saving diet plan:', error);
            alert('Failed to save diet plan. Please try again.');
            this.saveDietBtn.disabled = false;
            this.saveDietBtn.innerHTML = `
                <svg class="save-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h1.586a1 1 0 01.707.293l1.414 1.414a1 1 0 00.707.293H19a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"/>
                </svg>
                Save Diet Plan
            `;
        }
    }
}

// Initialize the diet bot when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new DietBot();
});
