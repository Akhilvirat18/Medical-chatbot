// ===================================
// CONFIGURATION & CONSTANTS
// ===================================
const STORAGE_KEYS = {
    REMINDERS: 'medicineReminders',
    SETTINGS: 'notificationSettings',
    STATS: 'reminderStats',
    NOTIFIED_TODAY: 'notifiedToday'
};

const DEFAULT_REMINDERS = [
    { 
        id: Date.now(), 
        name: 'Azithromycin 500mg', 
        time: '9:00 AM', 
        frequency: 'Once daily for 3 days', 
        active: true, 
        icon: '💊' 
    },
    { 
        id: Date.now() + 1, 
        name: 'Vitamin D3', 
        time: '8:00 AM', 
        frequency: 'Daily', 
        active: true, 
        icon: '💊' 
    },
    { 
        id: Date.now() + 2, 
        name: 'Blood Pressure Check', 
        time: '7:00 PM', 
        frequency: 'Every week', 
        active: false, 
        icon: '🩺' 
    }
];

// ===================================
// STATE MANAGEMENT
// ===================================
let reminders = [];
let notificationSettings = {
    push: true,
    email: false,
    sms: false
};
let stats = {
    completedThisWeek: 0
};
let notifiedToday = {};

// ===================================
// LOCALSTORAGE FUNCTIONS
// ===================================

/**
 * Load all data from localStorage
 */
function loadFromStorage() {
    try {
        // Load reminders
        const storedReminders = localStorage.getItem(STORAGE_KEYS.REMINDERS);
        if (storedReminders) {
            reminders = JSON.parse(storedReminders);
        } else {
            reminders = DEFAULT_REMINDERS;
            saveToStorage();
        }

        // Load notification settings
        const storedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (storedSettings) {
            notificationSettings = JSON.parse(storedSettings);
        }

        // Load stats
        const storedStats = localStorage.getItem(STORAGE_KEYS.STATS);
        if (storedStats) {
            stats = JSON.parse(storedStats);
        }

        // Load today's notifications
        const storedNotifiedToday = localStorage.getItem(STORAGE_KEYS.NOTIFIED_TODAY);
        if (storedNotifiedToday) {
            const data = JSON.parse(storedNotifiedToday);
            const today = new Date().toDateString();

            // Reset if it's a new day
            if (data.date === today) {
                notifiedToday = data.reminders;
            } else {
                notifiedToday = {};
                saveNotifiedToday();
            }
        } else {
            notifiedToday = {};
            saveNotifiedToday();
        }
    } catch (error) {
        console.error('Error loading from localStorage:', error);
        reminders = DEFAULT_REMINDERS;
    }
}

/**
 * Save all data to localStorage
 */
function saveToStorage() {
    try {
        localStorage.setItem(STORAGE_KEYS.REMINDERS, JSON.stringify(reminders));
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(notificationSettings));
        localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
    } catch (error) {
        console.error('Error saving to localStorage:', error);
        if (error.name === 'QuotaExceededError') {
            alert('Storage quota exceeded. Please delete some reminders.');
        }
    }
}

/**
 * Save today's notification tracking
 */
function saveNotifiedToday() {
    try {
        const today = new Date().toDateString();
        localStorage.setItem(STORAGE_KEYS.NOTIFIED_TODAY, JSON.stringify({
            date: today,
            reminders: notifiedToday
        }));
    } catch (error) {
        console.error('Error saving notification tracking:', error);
    }
}

// ===================================
// TIME UTILITY FUNCTIONS
// ===================================

/**
 * Convert 24-hour time to 12-hour format
 * @param {string} time24 - Time in 24-hour format (HH:MM)
 * @returns {string} Time in 12-hour format (h:MM AM/PM)
 */
function formatTime(time24) {
    const [hours, minutes] = time24.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
}

/**
 * Convert 12-hour time to 24-hour format
 * @param {string} time12 - Time in 12-hour format (h:MM AM/PM)
 * @returns {string} Time in 24-hour format (HH:MM)
 */
function convertTo24Hour(time12) {
    const [time, period] = time12.split(' ');
    let [hours, minutes] = time.split(':').map(Number);

    if (period === 'PM' && hours !== 12) {
        hours += 12;
    } else if (period === 'AM' && hours === 12) {
        hours = 0;
    }

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Get current time in 24-hour format
 * @returns {string} Current time (HH:MM)
 */
function getCurrentTime() {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

// ===================================
// NOTIFICATION FUNCTIONS
// ===================================

/**
 * Request notification permission from the user
 * @returns {Promise<boolean>} True if permission granted
 */
async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        console.warn('This browser does not support notifications');
        return false;
    }

    if (Notification.permission === 'granted') {
        return true;
    }

    if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
    }

    return false;
}

/**
 * Show browser notification for a reminder
 * @param {Object} reminder - The reminder object
 */
function showNotification(reminder) {
    if (!('Notification' in window)) {
        console.warn('Notifications not supported');
        return;
    }

    if (Notification.permission !== 'granted' || !notificationSettings.push) {
        return;
    }

    try {
        const notification = new Notification('Medicine Reminder', {
            body: `Time to take ${reminder.name}`,
            icon: '💊',
            badge: '💊',
            tag: reminder.id.toString(),
            requireInteraction: true,
            silent: false
        });

        notification.onclick = function() {
            window.focus();
            notification.close();
            markReminderCompleted(reminder.id);
        };
    } catch (error) {
        console.error('Error showing notification:', error);
    }
}

/**
 * Mark a reminder as completed
 * @param {number} reminderId - The ID of the completed reminder
 */
function markReminderCompleted(reminderId) {
    stats.completedThisWeek++;
    saveToStorage();
    updateStats();
    console.log(`Reminder ${reminderId} marked as completed`);
}

/**
 * Check all active reminders and send notifications if needed
 */
function checkReminders() {
    const currentTime = getCurrentTime();

    reminders.forEach(reminder => {
        if (reminder.active && !notifiedToday[reminder.id]) {
            const reminderTime24 = convertTo24Hour(reminder.time);

            if (reminderTime24 === currentTime) {
                showNotification(reminder);
                notifiedToday[reminder.id] = true;
                saveNotifiedToday();
                console.log(`Notification sent for: ${reminder.name}`);
            }
        }
    });
}

// ===================================
// RENDERING FUNCTIONS
// ===================================

/**
 * Render the reminders list
 */
function renderReminders() {
    const remindersList = document.getElementById('remindersList');

    if (!remindersList) return;

    remindersList.innerHTML = '';

    if (reminders.length === 0) {
        remindersList.innerHTML = `
            <div class="empty-state">
                No reminders yet. Click "Add Reminder" to create one.
            </div>
        `;
        return;
    }

    reminders.forEach((reminder, index) => {
        const reminderItem = document.createElement('div');
        reminderItem.className = 'reminder-item';
        reminderItem.innerHTML = `
            <div class="reminder-info">
                <div class="reminder-icon">${reminder.icon}</div>
                <div class="reminder-details">
                    <h3>${reminder.name}</h3>
                    <p>⏰ ${reminder.time} • ${reminder.frequency}</p>
                </div>
            </div>
            <div class="reminder-actions">
                <button class="btn-delete" onclick="deleteReminder(${index})" aria-label="Delete reminder" title="Delete">×</button>
                <div class="toggle-switch ${reminder.active ? 'active' : ''}" 
                     onclick="toggleReminder(${index}, this)" 
                     role="switch" 
                     aria-checked="${reminder.active}"
                     tabindex="0"></div>
            </div>
        `;
        remindersList.appendChild(reminderItem);
    });
}

/**
 * Render the weekly calendar view
 */
function renderCalendar() {
    const calendarBody = document.getElementById('calendarBody');

    if (!calendarBody) return;

    calendarBody.innerHTML = '';

    const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    weekdays.forEach(day => {
        const row = document.createElement('tr');

        const dayCell = document.createElement('td');
        dayCell.textContent = day;
        dayCell.style.fontWeight = '500';

        const remindersCell = document.createElement('td');

        // Get active reminders for this day
        const activeReminders = reminders.filter(r => 
            r.active && shouldShowOnDay(r.frequency, day)
        );

        if (activeReminders.length === 0) {
            remindersCell.innerHTML = '<span style="color: var(--color-text-secondary); font-size: 12px;">No reminders</span>';
        } else {
            activeReminders.forEach(reminder => {
                const badge = document.createElement('span');
                badge.className = 'calendar-badge';
                badge.textContent = `${reminder.time} - ${reminder.name.split(' ')[0]}`;
                remindersCell.appendChild(badge);
            });
        }

        row.appendChild(dayCell);
        row.appendChild(remindersCell);
        calendarBody.appendChild(row);
    });
}

/**
 * Determine if a reminder should show on a specific day
 * @param {string} frequency - The reminder frequency
 * @param {string} day - The day of the week
 * @returns {boolean} True if reminder should show
 */
function shouldShowOnDay(frequency, day) {
    const freq = frequency.toLowerCase();

    if (freq.includes('daily') || freq.includes('every day')) {
        return true;
    }

    if (freq.includes('every week')) {
        return day === 'Monday';
    }

    if (freq.includes('every 2 days')) {
        return ['Monday', 'Wednesday', 'Friday', 'Sunday'].includes(day);
    }

    if (freq.includes('every 3 days')) {
        return ['Monday', 'Thursday', 'Sunday'].includes(day);
    }

    return true;
}

/**
 * Update statistics display
 */
function updateStats() {
    const totalRemindersEl = document.getElementById('totalReminders');
    const activeTodayEl = document.getElementById('activeToday');
    const completedWeekEl = document.getElementById('completedWeek');

    if (totalRemindersEl) {
        totalRemindersEl.textContent = reminders.length;
    }

    if (activeTodayEl) {
        const activeCount = reminders.filter(r => r.active).length;
        activeTodayEl.textContent = activeCount;
    }

    if (completedWeekEl) {
        completedWeekEl.textContent = stats.completedThisWeek;
    }
}

/**
 * Update notification settings UI
 */
function updateNotificationSettingsUI() {
    const pushToggle = document.getElementById('pushToggle');
    const emailToggle = document.getElementById('emailToggle');
    const smsToggle = document.getElementById('smsToggle');

    if (pushToggle) {
        pushToggle.classList.toggle('active', notificationSettings.push);
        pushToggle.setAttribute('aria-checked', notificationSettings.push);
    }

    if (emailToggle) {
        emailToggle.classList.toggle('active', notificationSettings.email);
        emailToggle.setAttribute('aria-checked', notificationSettings.email);
    }

    if (smsToggle) {
        smsToggle.classList.toggle('active', notificationSettings.sms);
        smsToggle.setAttribute('aria-checked', notificationSettings.sms);
    }
}

// ===================================
// USER INTERACTION FUNCTIONS
// ===================================

/**
 * Toggle a reminder's active status
 * @param {number} index - The index of the reminder
 * @param {HTMLElement} element - The toggle switch element
 */
function toggleReminder(index, element) {
    if (index < 0 || index >= reminders.length) return;

    reminders[index].active = !reminders[index].active;
    element.classList.toggle('active');
    element.setAttribute('aria-checked', reminders[index].active);

    saveToStorage();
    updateStats();
    renderCalendar();
}

/**
 * Toggle a notification setting
 * @param {string} type - The setting type (push, email, sms)
 * @param {HTMLElement} element - The toggle switch element
 */
function toggleNotificationSetting(type, element) {
    if (!notificationSettings.hasOwnProperty(type)) return;

    notificationSettings[type] = !notificationSettings[type];
    element.classList.toggle('active');
    element.setAttribute('aria-checked', notificationSettings[type]);

    saveToStorage();

    // Request permission if enabling push notifications
    if (type === 'push' && notificationSettings[type]) {
        requestNotificationPermission();
    }
}

/**
 * Delete a reminder
 * @param {number} index - The index of the reminder to delete
 */
function deleteReminder(index) {
    if (index < 0 || index >= reminders.length) return;

    const reminder = reminders[index];
    const confirmed = confirm(`Are you sure you want to delete "${reminder.name}"?`);

    if (confirmed) {
        reminders.splice(index, 1);
        saveToStorage();
        renderReminders();
        renderCalendar();
        updateStats();
    }
}

/**
 * Open the add reminder modal
 */
function openModal() {
    const modal = document.getElementById('addReminderModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';

        // Focus on first input
        const firstInput = modal.querySelector('input');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }
}

/**
 * Close the add reminder modal
 */
function closeModal() {
    const modal = document.getElementById('addReminderModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';

        // Reset form
        const form = document.getElementById('reminderForm');
        if (form) {
            form.reset();
        }
    }
}

/**
 * Add a new reminder
 * @param {Event} event - The form submit event
 */
function addReminder(event) {
    event.preventDefault();

    const nameInput = document.getElementById('medicineName');
    const timeInput = document.getElementById('medicineTime');
    const frequencyInput = document.getElementById('medicineFrequency');

    if (!nameInput || !timeInput || !frequencyInput) return;

    const name = nameInput.value.trim();
    const time = formatTime(timeInput.value);
    const frequency = frequencyInput.value;

    if (!name || !time || !frequency) {
        alert('Please fill in all fields');
        return;
    }

    const newReminder = {
        id: Date.now(),
        name: name,
        time: time,
        frequency: frequency,
        active: true,
        icon: '💊'
    };

    reminders.push(newReminder);
    saveToStorage();
    renderReminders();
    renderCalendar();
    updateStats();
    closeModal();
}

// ===================================
// INITIALIZATION
// ===================================

/**
 * Initialize the application
 */
function initApp() {
    console.log('Initializing Medicine Reminder App...');

    // Load data from localStorage
    loadFromStorage();

    // Render UI components
    renderReminders();
    renderCalendar();
    updateStats();
    updateNotificationSettingsUI();

    // Request notification permission
    requestNotificationPermission();

    // Set up notification checking interval (every minute)
    setInterval(checkReminders, 60000);

    // Check immediately on load
    checkReminders();

    // Set up keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
        }
    });

    console.log(`✓ App initialized with ${reminders.length} reminders`);
}

// ===================================
// START APPLICATION
// ===================================

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}