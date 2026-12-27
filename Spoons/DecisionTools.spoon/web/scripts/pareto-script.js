// Pareto Analysis Tool

// Constants
const ITEM_TYPES = {
    UNGROUPED: 'ungrouped'
};

const SCORING_METHODS = {
    FREQUENCY: 'frequency',
    IMPACT: 'impact',
    CUSTOM: 'custom'
};

// Use centralized APP_CONFIG
const CONFIG = {
    ...APP_CONFIG.COMMON,
    ...APP_CONFIG.PARETO,
    DEFAULT_COLORS: [
        '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6',
        '#ec4899', '#14b8a6', '#f97316', '#06b6d4', '#a855f7'
    ]
};

class ParetoAnalyzer {
    constructor() {
        this.groups = [];
        this.items = [];
        this.scoringMethod = SCORING_METHODS.FREQUENCY;
        this.paretoThreshold = CONFIG.PARETO_THRESHOLD;
        this.analysis = {
            totalScore: 0,
            priorityGroupCount: 0,
            priorityGroupIds: []
        };
        this.pendingFocusTarget = null;
        
        this.initializeElements();
        
        // Initialize utility managers (after elements are initialized)
        this.themeManager = new ThemeManager(CONFIG.THEME_KEY);
        this.toasts = new ToastManager();
        this.storage = new StorageManager(CONFIG.STORAGE_KEY, CONFIG.STORAGE_VERSION);
        this.helpModalManager = new ModalManager(this.helpModal);
        
        // Initialize error handler
        this.errorHandler = new ErrorHandler({
            appName: 'ParetoAnalysis',
            toastManager: this.toasts
        });
        
        // Initialize import/export manager
        this.importExportManager = new ImportExportManager({
            appName: 'pareto-analysis',
            toastManager: this.toasts,
            validateItem: (item) => this.validateItem(item),
            getCategoryName: (type) => type === 'ungrouped' ? 'Ungrouped' : 'Grouped'
        });

        // Initialize sample data manager
        this.sampleDataManager = new SampleDataManager();

        // Initialize history manager
        this.history = new HistoryManager();

        // Initialize character counter utility
        const charCountElement = document.getElementById('char-count');
        this.charCounterUtil = new CharacterCounter(
            this.itemInput,
            charCountElement,
            { maxLength: CONFIG.MAX_ITEM_LENGTH, warningThreshold: 0.75, dangerThreshold: 0.9 }
        );
        
        this.themeManager.loadTheme();
        this.attachEventListeners();
        this.loadState();
        this.render();

        // Render storage indicator (tool-specific)
        this.storage.renderToolIndicator('#storage-indicator-container');
    }

    // Initialize DOM elements
    initializeElements() {
        this.itemForm = document.getElementById('item-form');
        this.itemInput = document.getElementById('main-input');
        this.scoringMethodSelect = document.getElementById('scoring-method');
        this.impactSelector = document.getElementById('impact-selector');
        this.impactInput = document.getElementById('impact-input');
        this.impactButtons = document.querySelectorAll('.impact-btn');
        
        this.groupsContainer = document.getElementById('groups-container');
        this.groupsEmpty = document.getElementById('groups-empty');
        this.groupsCount = document.getElementById('groups-count');
        this.ungroupedSection = document.getElementById('ungrouped-section');
        this.ungroupedList = document.getElementById('ungrouped-list');
        this.ungroupedCount = document.getElementById('ungrouped-count');
        
        this.analysisEmpty = document.getElementById('analysis-empty');
        this.chartContainer = document.getElementById('chart-container');
        this.paretoChart = document.getElementById('pareto-chart');
        this.rankingsContainer = document.getElementById('rankings-container');
        this.prioritySummary = document.getElementById('priority-summary');
        this.insightText = document.getElementById('insight-text');
        this.priorityList = document.getElementById('priority-list');
        this.toggleChartBtn = document.getElementById('toggle-chart');
        
        this.clearAllBtn = document.getElementById('clear-all');
        this.themeToggle = document.getElementById('theme-toggle');
        this.helpToggle = document.getElementById('help-toggle');
        this.helpModal = document.getElementById('help-modal');
        this.helpModalClose = document.getElementById('help-modal-close');
        this.contextMenu = document.getElementById('context-menu');
        this.toastContainer = document.getElementById('toast-container');
        
        // Import/Export controls
        this.loadSampleBtn = document.getElementById('load-sample-btn');
        this.importFile = document.getElementById('import-file');
        this.importBtn = document.getElementById('import-btn');
        this.exportSelect = document.getElementById('export-select');
        this.saveHistoryBtn = document.getElementById('save-history-btn');
        this.planAsTasksBtn = document.getElementById('plan-as-tasks-btn');

        this.currentContextTarget = null;
        this.chartVisible = false;
    }

    // Attach event listeners
    attachEventListeners() {
        // Form submission
        this.itemForm.addEventListener('submit', (e) => this.handleAddItem(e));
        
        // Keyboard shortcuts for impact selection (Ctrl+1-9, Ctrl+0 for 10)
        this.itemInput.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && this.scoringMethod === SCORING_METHODS.IMPACT) {
                let impactValue = null;
                
                if (e.key >= '1' && e.key <= '9') {
                    impactValue = e.key;
                } else if (e.key === '0') {
                    impactValue = '10';
                }
                
                if (impactValue) {
                    e.preventDefault();
                    this.setImpact(impactValue);
                    this.toasts.info(`Impact set to ${impactValue}`);
                }
            }
        });
        
        // Impact selector buttons
        this.impactButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.impactButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.impactInput.value = btn.dataset.impact;
            });
        });
        
        // Scoring method change
        this.scoringMethodSelect.addEventListener('change', (e) => {
            this.scoringMethod = e.target.value;
            // Show/hide impact selector based on scoring method
            if (e.target.value === SCORING_METHODS.IMPACT) {
                this.impactSelector.style.display = 'flex';
                // Announce change to screen readers
                this.impactSelector.setAttribute('aria-live', 'polite');
            } else {
                this.impactSelector.style.display = 'none';
            }
            
            // Show toast to guide users for Custom scoring
            if (e.target.value === SCORING_METHODS.CUSTOM) {
                this.toasts.info('Right-click groups to set custom scores');
            }
            
            this.updateAnalysis();
        });
        
        // Toggle chart
        this.toggleChartBtn.addEventListener('click', () => this.toggleChart());
        
        // Clear all
        this.clearAllBtn.addEventListener('click', () => this.clearAll());
        
        // Theme toggle
        this.themeToggle.addEventListener('click', () => this.themeManager.toggleTheme());
        
        // Help modal
        this.helpToggle.addEventListener('click', () => this.helpModalManager.toggle());
        this.helpModalClose.addEventListener('click', () => this.helpModalManager.close());
        this.helpModal.addEventListener('click', (e) => {
            if (e.target === this.helpModal) {
                this.helpModalManager.close();
            }
        });
        
        // Import/Export event listeners
        this.loadSampleBtn.addEventListener('click', () => {
            this.handleLoadSample();
        });

        this.importBtn.addEventListener('click', () => {
            this.importFile.click();
        });
        
        this.importFile.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                await this.handleImport(file);
            }
            e.target.value = '';
        });
        
        this.exportSelect.addEventListener('change', (e) => {
            const format = e.target.value;
            if (format === 'json') {
                this.handleExportJSON();
            } else if (format === 'csv') {
                this.handleExportCSV();
            }
            e.target.value = '';
        });

        this.saveHistoryBtn.addEventListener('click', () => this.handleSaveToHistory());
        this.planAsTasksBtn.addEventListener('click', () => this.planAsTasks());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        
        // Context menu
        document.addEventListener('click', (e) => this.handleClickOutside(e));
        document.addEventListener('contextmenu', (e) => this.handleRightClick(e));
        
        this.contextMenu.addEventListener('click', (e) => {
            if (e.target.classList.contains('context-menu-item')) {
                this.handleContextAction(e.target.dataset.action);
            }
        });
    }

    // Handle add item
    handleAddItem(e) {
        e.preventDefault();
        
        const text = this.itemInput.value.trim();
        if (!text) return;
        
        // Check for /group command
        if (text.toLowerCase().startsWith('/group')) {
            const groupName = text.substring(6).trim();
            this.createGroup(groupName);
            this.itemInput.value = '';
            this.charCounterUtil.reset();
            return;
        }
        
        const item = {
            id: this.generateId('item'),
            text: text,
            groupId: null,
            impact: parseInt(this.impactInput.value) || CONFIG.IMPACT_DEFAULT,
            createdAt: new Date().toISOString()
        };
        
        this.items.push(item);
        this.itemInput.value = '';
        this.setImpact(CONFIG.IMPACT_DEFAULT); // Reset to medium (5) for next item
        this.charCounterUtil.reset();
        this.saveState();
        this.render();
        this.toasts.success('Item added');
    }

    // Create new group
    async createGroup(providedName = null) {
        const name = providedName || await ModalManager.prompt('Enter group name:', '', {
            title: 'New group', confirmText: 'Create'
        });
        if (!name || !name.trim()) return;
        
        const group = {
            id: this.generateId('group'),
            name: name.trim(),
            color: this.getNextColor(),
            score: 0,
            scoreMethod: this.scoringMethod,
            itemCount: 0,
            percentage: 0,
            cumulativePercentage: 0,
            rank: 0,
            isPriority: false,
            customScore: 0,
            createdAt: new Date().toISOString()
        };
        
        this.groups.push(group);
        this.saveState();
        this.updateAnalysis();
        this.toasts.success(`Group "${name.trim()}" created`);
    }

    // Generate unique ID
    generateId(prefix) {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Get impact level for visual indicator (ENH-3)
    getImpactLevel(value) {
        if (value >= 1 && value <= 3) return 'low';
        if (value >= 4 && value <= 7) return 'medium';
        if (value >= 8 && value <= 10) return 'high';
        return 'none';
    }
    
    // Create enhanced impact badge HTML (ENH-3)
    createImpactBadgeHTML(itemId, impact) {
        const level = this.getImpactLevel(impact);
        return `
            <button class="item-impact impact-level-${level}" data-item-id="${itemId}" tabindex="0" aria-label="Change impact value">
                <span class="impact-value">${impact}</span>
                <span class="impact-bar"></span>
            </button>
        `;
    }
    
    // Attach impact badge listeners (HP-1 - extracted to reduce duplication)
    attachImpactBadgeListeners(badge, itemId) {
        badge.addEventListener('click', () => this.editItemImpact(itemId));
        
        badge.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                this.editItemImpact(itemId);
            } else if (e.altKey && this.scoringMethod === SCORING_METHODS.IMPACT) {
                let impactValue = null;
                
                if (e.key >= '1' && e.key <= '9') {
                    impactValue = parseInt(e.key);
                } else if (e.key === '0') {
                    impactValue = 10;
                }
                
                if (impactValue) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.setItemImpact(itemId, impactValue);
                }
            }
        });
    }

    // Get next available color
    getNextColor() {
        const usedColors = this.groups.map(g => g.color);
        const availableColors = CONFIG.DEFAULT_COLORS.filter(c => !usedColors.includes(c));
        return availableColors.length > 0 ? availableColors[0] : CONFIG.DEFAULT_COLORS[0];
    }

    // Calculate frequency score
    calculateFrequencyScore(groupId) {
        return this.items.filter(item => item.groupId === groupId).length;
    }

    // Calculate impact score
    calculateImpactScore(groupId) {
        return this.items
            .filter(item => item.groupId === groupId)
            .reduce((sum, item) => sum + (item.impact || CONFIG.IMPACT_DEFAULT), 0);
    }

    // Calculate custom score
    calculateCustomScore(groupId) {
        const group = this.groups.find(g => g.id === groupId);
        return group ? group.customScore || 0 : 0;
    }

    // Update group scores
    updateGroupScores() {
        this.groups.forEach(group => {
            // Imported groups have none, and setCustomScore needs it
            group.customScore ??= 0;
            
            switch(this.scoringMethod) {
                case SCORING_METHODS.FREQUENCY:
                    group.score = this.calculateFrequencyScore(group.id);
                    break;
                case SCORING_METHODS.IMPACT:
                    group.score = this.calculateImpactScore(group.id);
                    break;
                case SCORING_METHODS.CUSTOM:
                    group.score = this.calculateCustomScore(group.id);
                    break;
            }
            
            group.itemCount = this.items.filter(i => i.groupId === group.id).length;
        });
    }

    // Sort groups by score
    sortGroupsByScore() {
        return [...this.groups].sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return a.createdAt.localeCompare(b.createdAt);
        });
    }

    // Calculate percentages
    calculatePercentages() {
        const totalScore = this.groups.reduce((sum, g) => sum + g.score, 0);
        
        if (totalScore === 0) {
            this.groups.forEach(g => {
                g.percentage = 0;
                g.cumulativePercentage = 0;
            });
            return;
        }
        
        const sortedGroups = this.sortGroupsByScore();
        let cumulativeScore = 0;
        
        sortedGroups.forEach((group, index) => {
            group.percentage = (group.score / totalScore) * 100;
            cumulativeScore += group.score;
            group.cumulativePercentage = (cumulativeScore / totalScore) * 100;
            group.rank = index + 1;
        });
    }

    // Identify priority groups
    identifyPriorityGroups() {
        const sortedGroups = this.sortGroupsByScore();
        const priorityIds = [];
        // While all scores are 0, so is every cumulative percentage: no group is a priority
        const hasScores = sortedGroups.some(g => g.score > 0);
        
        // Mark groups whose cumulative percentage is within the threshold
        // This identifies the "vital few" that contribute to 80% of results
        for (const group of sortedGroups) {
            // Include this group if adding it keeps us at or below threshold
            // OR if it's the first group (ensure at least one priority)
            if (hasScores && group.cumulativePercentage <= this.paretoThreshold) {
                group.isPriority = true;
                priorityIds.push(group.id);
            } else {
                group.isPriority = false;
            }
        }
        
        // Edge case: if no groups qualify (e.g., first group is already > 80%)
        // Mark the top group as priority
        if (hasScores && priorityIds.length === 0) {
            sortedGroups[0].isPriority = true;
            priorityIds.push(sortedGroups[0].id);
        }
        
        this.analysis.priorityGroupIds = priorityIds;
        this.analysis.priorityGroupCount = priorityIds.length;
        this.analysis.totalScore = this.groups.reduce((sum, g) => sum + g.score, 0);
    }

    // Update complete analysis
    updateAnalysis() {
        this.updateGroupScores();
        this.calculatePercentages();
        this.identifyPriorityGroups();
        this.saveState();
        this.render();
    }

    // Move item to group
    moveItemToGroup(itemId, groupId) {
        const item = this.items.find(i => i.id === itemId);
        if (!item) return;
        
        item.groupId = groupId;
        this.updateAnalysis();
        
        if (groupId) {
            const group = this.groups.find(g => g.id === groupId);
            if (group) {
                this.showToast(`Moved to ${group.name}`, 'info', group.color);
            }
        } else {
            // Use gray color for ungrouped items
            this.showToast('Moved to Ungrouped', 'info', '#9ca3af');
        }
    }

    // Delete item
    deleteItem(itemId) {
        const item = this.items.find(i => i.id === itemId);
        if (!item) return;
        
        // If item is in a group, remove from group instead of deleting
        if (item.groupId) {
            item.groupId = null;
            this.updateAnalysis();
            this.showToast('Item removed from group', 'info', '#9ca3af');
        } else {
            // Only delete if ungrouped
            this.items = this.items.filter(i => i.id !== itemId);
            this.updateAnalysis();
            this.showToast('Item deleted', 'info', '#9ca3af', '#1f2937');
        }
    }
    
    // Edit item impact
    editItemImpact(itemId) {
        const item = this.items.find(i => i.id === itemId);
        if (!item) return;
        
        // Cycle through impact values (1-10)
        let currentImpact = item.impact || CONFIG.IMPACT_DEFAULT;
        let newImpact = currentImpact >= CONFIG.IMPACT_MAX ? CONFIG.IMPACT_MIN : currentImpact + 1;
        
        item.impact = newImpact;
        this.updateAnalysis();
        
        // Show toast with group color if item is in a group, gray if ungrouped
        if (item.groupId) {
            const group = this.groups.find(g => g.id === item.groupId);
            if (group) {
                this.showToast(`Impact set to ${newImpact}`, 'success', group.color);
                return;
            }
        }
        // Gray background for ungrouped items
        this.showToast(`Impact set to ${newImpact}`, 'success', '#9ca3af', '#1f2937');
    }
    
    // Set item impact to specific value (for keyboard shortcuts)
    setItemImpact(itemId, impactValue) {
        const item = this.items.find(i => i.id === itemId);
        if (!item) return;
        
        item.impact = impactValue;
        
        // Store focus target before update
        this.pendingFocusTarget = itemId;
        this.updateAnalysis();
        
        // Show toast with group color if item is in a group, gray if ungrouped
        if (item.groupId) {
            const group = this.groups.find(g => g.id === item.groupId);
            if (group) {
                this.showToast(`Impact set to ${impactValue}`, 'success', group.color);
                return;
            }
        }
        // Gray background for ungrouped items
        this.showToast(`Impact set to ${impactValue}`, 'success', '#9ca3af', '#1f2937');
    }

    // Delete group
    async deleteGroup(groupId) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const itemsInGroup = this.items.filter(i => i.groupId === groupId);
        if (itemsInGroup.length > 0) {
            const confirmed = await ModalManager.confirm(
                `This group has ${itemsInGroup.length} items. Move them to ungrouped?`,
                { title: 'Delete group', confirmText: 'Delete' }
            );
            if (!confirmed) return;
            itemsInGroup.forEach(item => item.groupId = null);
        }
        
        this.groups = this.groups.filter(g => g.id !== groupId);
        this.updateAnalysis();
        this.toasts.info(`Group "${group.name}" deleted`);
    }

    // Rename group
    async renameGroup(groupId) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const newName = await ModalManager.prompt('Enter new group name:', group.name, {
            title: 'Rename group', confirmText: 'Rename'
        });
        if (!newName || !newName.trim()) return;
        
        group.name = newName.trim();
        this.saveState();
        this.render();
        this.toasts.success('Group renamed');
    }
    
    // Start inline rename (ENH-2)
    startInlineRename(element, groupId) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const originalName = group.name;
        const input = document.createElement('input');
        input.type = 'text';
        input.value = originalName;
        input.className = 'group-name-input';
        input.maxLength = 50;
        
        // Store the element for later
        const parent = element.parentElement;
        element.style.display = 'none';
        parent.insertBefore(input, element);
        
        input.focus();
        input.select();
        
        const finishEdit = (save) => {
            const newName = input.value.trim();
            
            if (save && newName && newName !== originalName) {
                group.name = newName;
                this.saveState();
                this.render();
                this.toasts.success('Group renamed');
            } else {
                input.remove();
                element.style.display = '';
            }
        };
        
        input.addEventListener('blur', () => finishEdit(true));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                finishEdit(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                finishEdit(false);
            }
        });
    }

    // Change group color
    async changeGroupColor(groupId) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const newColor = await ModalManager.prompt('Enter color (hex):', group.color || '', {
            title: 'Change color', confirmText: 'Change'
        });
        if (!newColor || !newColor.trim()) return;
        
        group.color = newColor.trim();
        this.saveState();
        this.render();
        this.toasts.success('Color updated');
    }

    // Set custom score
    async setCustomScore(groupId) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        const scoreStr = await ModalManager.prompt('Enter custom score (0-10000):', group.customScore.toString(), {
            title: 'Set custom score', confirmText: 'Set'
        });
        if (scoreStr === null) return;
        
        const score = parseFloat(scoreStr);
        if (isNaN(score) || score < 0 || score > 10000) {
            this.showToast('Score must be between 0 and 10,000', 'error');
            return;
        }
        
        group.customScore = score;
        this.updateAnalysis();
        this.toasts.success('Custom score set');
    }
    
    // Set custom score quickly via keyboard (1-10 scale)
    setCustomScoreQuick(groupId, scoreValue) {
        const group = this.groups.find(g => g.id === groupId);
        if (!group) return;
        
        group.customScore = scoreValue;
        this.updateAnalysis();
        this.showToast(`Score set to ${scoreValue}`, 'success', group.color);
    }

    // Toggle chart visibility
    toggleChart() {
        this.chartVisible = !this.chartVisible;
        if (this.chartVisible) {
            this.chartContainer.style.display = 'block';
            this.toggleChartBtn.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                Hide Chart
            `;
            this.drawParetoChart();
        } else {
            this.chartContainer.style.display = 'none';
            this.toggleChartBtn.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="20" x2="12" y2="10"></line>
                    <line x1="18" y1="20" x2="18" y2="4"></line>
                    <line x1="6" y1="20" x2="6" y2="16"></line>
                </svg>
                Show Chart
            `;
        }
    }

    // Draw Pareto chart
    //   - the chart is as wide as its box, and sharp on Retina screens
    //   - the margins are made to fit the group names, slanted if they need it
    //   - scores are under the bars, where the line and its percentages never are
    //   - percentages have a dark background, to be readable on any bar
    drawParetoChart() {
        const FONT = '-apple-system, BlinkMacSystemFont, sans-serif';
        const isDark = document.body.classList.contains('dark-mode');
        const TEXT = isDark ? '#e5e7eb' : '#1f2937';
        const AXIS = isDark ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)';
        const GRID = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
        const LINE = '#f59e0b', THRESHOLD = '#ff6b6b', DARK = 'rgba(24, 24, 27, 0.9)';
        const PLOT_HEIGHT = 300, TOP = 64, RIGHT = 56, MIN_LEFT = 56, MAX_BAR = 120;
        const MAX_NAME = 240, NAMES_BELOW = 34;   // px: longest name, and its distance from the axis
        const SLANT = Math.SQRT1_2;               // sin and cos of 45°

        const canvas = this.paretoChart, ctx = canvas.getContext('2d');
        const groups = this.sortGroupsByScore().filter(g => g.score > 0);
        if (!groups.length) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }

        const box = canvas.parentElement, style = getComputedStyle(box);
        const width = Math.max(400,
            Math.floor(box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)));

        // group names, shortened only if they are very long
        const nameFont = `12px ${FONT}`;
        ctx.font = nameFont;
        const measure = text => ctx.measureText(text).width;
        const names = groups.map(g => {
            let name = g.name;
            if (measure(name) > MAX_NAME) {
                const chars = [...name];
                while (chars.length && measure(chars.join('') + '…') > MAX_NAME) chars.pop();
                name = chars.join('').trimEnd() + '…';
            }
            return { name, width: measure(name) };
        });
        const longest = Math.max(...names.map(n => n.width));
        const slanted = longest > (width - MIN_LEFT - RIGHT) / groups.length - 12;

        // a slanted name reaches left of its bar: widen the margin until all fit
        let left = MIN_LEFT;
        if (slanted) names.forEach((n, i) => {
            const across = (i + 0.5) / groups.length;
            left = Math.max(left, (n.width * SLANT + 12 - (width - RIGHT) * across) / (1 - across));
        });
        const bottom = NAMES_BELOW + (slanted ? longest * SLANT + 12 : 12);
        const height = Math.ceil(TOP + PLOT_HEIGHT + bottom);

        // setting the size also clears the canvas
        const scale = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        canvas.style.width = width + 'px';   // the height follows (height: auto)
        ctx.scale(scale, scale);

        const right = width - RIGHT, base = TOP + PLOT_HEIGHT;
        const slot = (right - left) / groups.length;
        const barWidth = Math.min(slot * 0.85, MAX_BAR);
        const centre = i => left + (i + 0.5) * slot;
        const percentY = percent => base - percent / 100 * PLOT_HEIGHT;
        const text = (string, x, y, { font = `12px ${FONT}`, color = TEXT, align = 'center' } = {}) => {
            ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
            ctx.fillText(string, x, y);
        };
        const line = (points, color, lineWidth, dash = []) => {
            ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.setLineDash(dash);
            ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
        };

        text('Pareto Chart', width / 2, 14, { font: `600 16px ${FONT}` });

        // score axis, in steps of 1, 2 or 5 (× 10, 100, ...) so that no value repeats
        const maxScore = Math.max(...groups.map(g => g.score));
        const power = 10 ** Math.floor(Math.log10(maxScore / 5));
        let step = [1, 2, 5, 10].map(n => n * power).find(s => maxScore / s <= 5);
        if (groups.every(g => Number.isInteger(g.score))) step = Math.max(1, step);
        const decimals = Math.max(0, -Math.floor(Math.log10(step)));
        for (let n = 0; n * step <= maxScore * 1.0001; n++) {
            const y = base - n * step / maxScore * PLOT_HEIGHT;
            line([[left, y], [right, y]], n ? GRID : AXIS, 1);
            text((n * step).toFixed(decimals), left - 10, y, { align: 'right' });
        }
        line([[left, TOP], [left, base]], AXIS, 1);

        groups.forEach((g, i) => {
            const barHeight = g.score / maxScore * PLOT_HEIGHT;
            ctx.fillStyle = g.isPriority ? g.color : '#6b7280';
            ctx.fillRect(centre(i) - barWidth / 2, base - barHeight, barWidth, barHeight);

            ctx.font = `600 12px ${FONT}`;
            if (measure(String(g.score)) < slot) text(String(g.score), centre(i), base + 14, { font: ctx.font });

            ctx.save();
            ctx.translate(centre(i), base + NAMES_BELOW);
            if (slanted) ctx.rotate(-Math.PI / 4);
            text(names[i].name, 0, 0, { font: nameFont, align: slanted ? 'right' : 'center' });
            ctx.restore();
        });

        const thresholdY = percentY(this.paretoThreshold);
        line([[left, thresholdY], [right, thresholdY]], THRESHOLD, 2, [5, 5]);
        text(`${this.paretoThreshold}%`, right + 8, thresholdY,
            { font: `600 12px ${FONT}`, color: THRESHOLD, align: 'left' });

        // the cumulative line, edged so that it shows on a bar of the same colour
        const points = groups.map((g, i) => [centre(i), percentY(g.cumulativePercentage)]);
        line(points, DARK, 6);
        line(points, LINE, 3);
        points.forEach(([x, y]) => {
            ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI);
            ctx.fillStyle = LINE; ctx.fill();
            ctx.strokeStyle = DARK; ctx.lineWidth = 1.5; ctx.stroke();
        });

        // its percentages, from the last (100%) back; with many groups, those that
        // would cover one already drawn are left out (the table below has them all)
        const labelFont = `600 12px ${FONT}`, drawn = [];
        for (let i = groups.length - 1; i >= 0; i--) {
            const label = `${groups[i].cumulativePercentage.toFixed(1)}%`;
            ctx.font = labelFont;
            const w = measure(label) + 10, h = 18, [x, pointY] = points[i], y = pointY - 18;
            if (drawn.some(d => Math.abs(d.x - x) < (d.w + w) / 2 + 2 && Math.abs(d.y - y) < h + 2)) continue;
            drawn.push({ x, y, w });
            ctx.fillStyle = DARK;
            ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 5); ctx.fill();
            text(label, x, y, { font: labelFont, color: LINE });
        }
    }

    // Clear all data
    async clearAll() {
        const confirmed = await ModalManager.confirm(
            'Clear all groups and items?\n\nThis will delete all data. This action cannot be undone.',
            {
                title: 'Clear All Data',
                confirmText: 'Clear All',
                cancelText: 'Cancel'
            }
        );

        if (!confirmed) return;

        this.groups = [];
        this.items = [];
        this.saveState();
        this.render();
        this.toasts.info('All data cleared');
    }

    // Show a message on a background colour, such as that of its group
    showToast(message, type, backgroundColor, textColor) {
        // White text is too faint on light grey
        if (backgroundColor === '#9ca3af') textColor ??= '#1f2937';
        const options = { backgroundColor, textColor };
        if (type === 'error') this.toasts.error(message, options);
        else this.toasts.show(message, { ...options, type });
    }

    // Handle keyboard shortcuts
    handleKeyboard(e) {
        // Handle global shortcuts first (even in input fields)
        if (e.ctrlKey || e.metaKey) {
            switch(e.key.toLowerCase()) {
                case 'i':
                    e.preventDefault();
                    this.itemInput.focus();
                    return;
                case 'u':
                    e.preventDefault();
                    this.scrollToSection('ungrouped-section');
                    return;
                case 'g':
                    e.preventDefault();
                    this.scrollToSection('groups-section');
                    return;
                case 'r':
                    e.preventDefault();
                    this.scrollToSection('analysis-section');
                    return;
                case 'a':
                    e.preventDefault();
                    this.toggleChart();
                    return;
            }
        }
        
        // Ignore other keys if typing in input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            if (e.key === 'Escape') {
                e.target.blur();
            }
            return;
        }
        
        if (e.key === '?') {
            this.helpModalManager.toggle();
        } else if (e.key === 'Escape') {
            this.closeContextMenu();
            if (this.helpModalManager.isOpen()) {
                this.helpModalManager.close();
            }
        }
    }
    
    // Scroll to section
    scrollToSection(sectionId) {
        const section = document.getElementById(sectionId);
        if (section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }
    
    // Set impact value
    setImpact(impact) {
        this.impactInput.value = impact;
        
        // Update active state on buttons
        this.impactButtons.forEach(btn => {
            if (btn.dataset.impact === impact.toString()) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // Handle right click
    handleRightClick(e) {
        const groupCard = e.target.closest('.group-card');
        if (groupCard) {
            e.preventDefault();
            this.currentContextTarget = groupCard;
            this.showContextMenu(e.clientX, e.clientY);
        }
    }

    // Show context menu
    showContextMenu(x, y) {
        this.contextMenu.style.left = `${x}px`;
        this.contextMenu.style.top = `${y}px`;
        this.contextMenu.setAttribute('aria-hidden', 'false');
        this.contextMenu.classList.add('visible');
    }

    // Close context menu
    closeContextMenu() {
        this.contextMenu.setAttribute('aria-hidden', 'true');
        this.contextMenu.classList.remove('visible');
        this.currentContextTarget = null;
    }

    // Handle context menu action
    handleContextAction(action) {
        if (!this.currentContextTarget) return;
        
        const groupId = this.currentContextTarget.dataset.groupId;
        
        switch(action) {
            case 'rename':
                this.renameGroup(groupId);
                break;
            case 'color':
                this.changeGroupColor(groupId);
                break;
            case 'score':
                this.setCustomScore(groupId);
                break;
            case 'delete':
                this.deleteGroup(groupId);
                break;
        }
        
        this.closeContextMenu();
    }

    // Handle click outside
    handleClickOutside(e) {
        if (!this.contextMenu.contains(e.target)) {
            this.closeContextMenu();
        }
    }

    // Render all
    render() {
        this.renderGroups();
        this.renderUngrouped();
        this.renderAnalysis();
        this.updateCounts();
        
        // Restore focus if pending (HP-2 - improved focus restoration)
        if (this.pendingFocusTarget) {
            requestAnimationFrame(() => {
                const badge = document.querySelector(`.item-impact[data-item-id="${this.pendingFocusTarget}"]`);
                if (badge) badge.focus();
                this.pendingFocusTarget = null;
            });
        }
    }

    // Render groups
    renderGroups() {
        if (this.groups.length === 0) {
            this.groupsEmpty.style.display = 'flex';
            this.groupsContainer.innerHTML = '';
            this.groupsContainer.appendChild(this.groupsEmpty);
            return;
        }
        
        this.groupsEmpty.style.display = 'none';
        this.groupsContainer.innerHTML = '';
        
        const sortedGroups = this.sortGroupsByScore();
        
        sortedGroups.forEach(group => {
            const groupCard = this.createGroupCard(group);
            this.groupsContainer.appendChild(groupCard);
        });
    }

    // Create group card
    createGroupCard(group) {
        const card = document.createElement('div');
        card.className = `group-card ${group.isPriority ? 'priority' : ''}`;
        card.dataset.groupId = group.id;
        
        // Make card focusable in Custom scoring mode for keyboard shortcuts
        if (this.scoringMethod === SCORING_METHODS.CUSTOM) {
            card.tabIndex = 0;
            card.setAttribute('aria-label', `${group.name} - Score: ${group.customScore}. Press Enter to set score`);
        }
        
        const items = this.items.filter(i => i.groupId === group.id);
        
        card.innerHTML = `
            <div class="group-header">
                <span class="group-color" style="background: ${group.color}"></span>
                <h3 class="group-name-editable" data-group-id="${group.id}" tabindex="0" aria-label="Group name, double-click to edit">${group.name}</h3>
                <span class="group-score">${group.score}</span>
                <button class="group-delete-btn" data-group-id="${group.id}" aria-label="Delete group">×</button>
            </div>
            <div class="group-stats">
                <div class="stat">
                    <span class="label">Rank:</span>
                    <span class="value">#${group.rank}</span>
                </div>
                <div class="stat">
                    <span class="label">Share:</span>
                    <span class="value">${group.percentage.toFixed(1)}%</span>
                </div>
                <div class="stat">
                    <span class="label">Cumulative:</span>
                    <span class="value">${group.cumulativePercentage.toFixed(1)}%</span>
                </div>
            </div>
            <ul class="group-items">
                ${items.map(item => `
                    <li class="group-item" data-item-id="${item.id}">
                        <span>${item.text}</span>
                        <div class="item-actions">
                            ${this.scoringMethod === SCORING_METHODS.IMPACT ? this.createImpactBadgeHTML(item.id, item.impact) : ''}
                            <select class="group-transfer" data-item-id="${item.id}" aria-label="Move to group">
                                <option value="">Move to...</option>
                                ${this.groups.filter(g => g.id !== group.id).map((g, index) => `<option value="${g.id}">${index + 1}. ${g.name}</option>`).join('')}
                                <option value="null">Ungrouped</option>
                            </select>
                            <button class="item-delete" data-item-id="${item.id}" aria-label="Remove from group">×</button>
                        </div>
                    </li>
                `).join('')}
            </ul>
            ${group.isPriority ? '<span class="priority-badge">★ Priority</span>' : ''}
        `;
        
        // Add delete listeners
        card.querySelectorAll('.item-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteItem(btn.dataset.itemId);
            });
        });
        
        // Add impact edit listeners
        card.querySelectorAll('.item-impact').forEach(btn => {
            this.attachImpactBadgeListeners(btn, btn.dataset.itemId);
        });
        
        // Add group transfer listeners
        card.querySelectorAll('.group-transfer').forEach(select => {
            select.addEventListener('change', (e) => {
                if (e.target.value) {
                    const targetGroupId = e.target.value === 'null' ? null : e.target.value;
                    this.moveItemToGroup(select.dataset.itemId, targetGroupId);
                }
            });
        });
        
        // Add group delete listener
        const groupDeleteBtn = card.querySelector('.group-delete-btn');
        if (groupDeleteBtn) {
            groupDeleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteGroup(groupDeleteBtn.dataset.groupId);
            });
        }
        
        // Add inline rename listener (ENH-2)
        const groupNameEl = card.querySelector('.group-name-editable');
        if (groupNameEl) {
            groupNameEl.addEventListener('dblclick', () => {
                this.startInlineRename(groupNameEl, group.id);
            });
            
            groupNameEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.startInlineRename(groupNameEl, group.id);
                }
            });
        }
        
        // Add keyboard shortcuts for custom scoring: Enter, and Alt+1-9,0 (not on
        // a Mac, where Option+number types other characters)
        if (this.scoringMethod === SCORING_METHODS.CUSTOM) {
            card.addEventListener('keydown', async (e) => {
                // Not on the name or a button inside the card: Enter has its own use there
                if (e.key !== 'Enter' || e.target !== card || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
                e.preventDefault();
                await this.setCustomScore(group.id);
                // A new score redraws the cards, and the dialog took the focus
                [...this.groupsContainer.children].find(c => c.dataset.groupId === group.id)?.focus();
            });
            
            card.addEventListener('keydown', (e) => {
                if (e.altKey) {
                    let scoreValue = null;
                    
                    if (e.key >= '1' && e.key <= '9') {
                        scoreValue = parseInt(e.key);
                    } else if (e.key === '0') {
                        scoreValue = 10;
                    }
                    
                    if (scoreValue) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.setCustomScoreQuick(group.id, scoreValue);
                    }
                }
            });
        }
        
        return card;
    }

    // Render ungrouped items
    renderUngrouped() {
        const ungrouped = this.items.filter(i => !i.groupId);
        
        this.ungroupedList.innerHTML = '';
        
        if (ungrouped.length === 0) {
            this.ungroupedSection.style.display = 'none';
            return;
        }
        
        this.ungroupedSection.style.display = 'block';
        
        ungrouped.forEach(item => {
            const li = document.createElement('li');
            li.className = 'ungrouped-item';
            li.innerHTML = `
                <span>${item.text}</span>
                <div class="item-actions">
                    ${this.scoringMethod === SCORING_METHODS.IMPACT ? this.createImpactBadgeHTML(item.id, item.impact) : ''}
                    <select class="group-selector" data-item-id="${item.id}">
                        <option value="">Move to group...</option>
                        ${this.groups.map((g, index) => `<option value="${g.id}">${index + 1}. ${g.name}</option>`).join('')}
                    </select>
                    <button class="item-delete" data-item-id="${item.id}" aria-label="Delete item">×</button>
                </div>
            `;
            
            const impactBtn = li.querySelector('.item-impact');
            if (impactBtn) {
                this.attachImpactBadgeListeners(impactBtn, item.id);
            }
            
            const selector = li.querySelector('.group-selector');
            selector.addEventListener('change', (e) => {
                if (e.target.value) {
                    this.moveItemToGroup(item.id, e.target.value);
                }
            });
            
            const deleteBtn = li.querySelector('.item-delete');
            deleteBtn.addEventListener('click', () => this.deleteItem(item.id));
            
            this.ungroupedList.appendChild(li);
        });
    }

    // Render analysis
    renderAnalysis() {
        if (this.groups.length === 0 || this.analysis.totalScore === 0) {
            this.analysisEmpty.style.display = 'flex';
            this.rankingsContainer.innerHTML = '';
            this.prioritySummary.style.display = 'none';
            return;
        }
        
        this.analysisEmpty.style.display = 'none';
        
        // Render rankings table
        this.renderRankings();
        
        // Render priority summary
        this.renderPrioritySummary();
        
        // Update chart if visible
        if (this.chartVisible) {
            this.drawParetoChart();
        }
    }

    // Render rankings table
    renderRankings() {
        const sortedGroups = this.sortGroupsByScore();
        
        this.rankingsContainer.innerHTML = `
            <table class="rankings-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Group</th>
                        <th>Score</th>
                        <th>Share %</th>
                        <th>Cumulative %</th>
                        <th>Priority</th>
                    </tr>
                </thead>
                <tbody>
                    ${sortedGroups.map(group => `
                        <tr class="${group.isPriority ? 'priority-row' : ''}">
                            <td>${group.rank}</td>
                            <td>
                                <span class="table-color" style="background: ${group.color}"></span>
                                ${group.name}
                            </td>
                            <td>${group.score}</td>
                            <td>${group.percentage.toFixed(1)}%</td>
                            <td>${group.cumulativePercentage.toFixed(1)}%</td>
                            <td>${group.isPriority ? '★ YES' : 'no'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    // Render priority summary
    renderPrioritySummary() {
        const priorityGroups = this.groups.filter(g => g.isPriority).sort((a, b) => a.rank - b.rank);
        
        if (priorityGroups.length === 0) {
            this.prioritySummary.style.display = 'none';
            return;
        }
        
        this.prioritySummary.style.display = 'block';
        
        const totalGroups = this.groups.length;
        const priorityPercentage = (priorityGroups.length / totalGroups) * 100;
        const maxCumulative = Math.max(...priorityGroups.map(g => g.cumulativePercentage));
        
        this.insightText.textContent = `Focus on ${priorityGroups.length} group${priorityGroups.length > 1 ? 's' : ''} (${priorityPercentage.toFixed(0)}% of groups) to address ${maxCumulative.toFixed(1)}% of all issues.`;
        
        this.priorityList.innerHTML = priorityGroups.map(group => `
            <li>
                <span class="priority-color" style="background: ${group.color}"></span>
                ${group.name} (${group.itemCount} item${group.itemCount !== 1 ? 's' : ''}, ${group.percentage.toFixed(1)}%)
            </li>
        `).join('');
    }

    /**
     * Open the Eisenhower matrix with the priority groups as tasks. They matter
     * most, but how urgent they are isn't known, so they go to Schedule.
     * takeOverTasks() there reads them.
     */
    planAsTasks() {
        const tasks = this.groups.filter(g => g.isPriority).sort((a, b) => a.rank - b.rank).map(g => g.name);
        localStorage.setItem('tasks_eisenhower-matrix', JSON.stringify({ source: 'Pareto', quadrant: 'schedule', tasks }));
        window.location.href = HistoryManager.getToolUrl('eisenhower-matrix');
    }

    // Update counts
    updateCounts() {
        this.groupsCount.textContent = `(${this.groups.length})`;
        this.ungroupedCount.textContent = `(${this.items.filter(i => !i.groupId).length})`;
    }

    // Save state to localStorage
    saveState() {
        this.storage.save({
            scoringMethod: this.scoringMethod,
            paretoThreshold: this.paretoThreshold,
            groups: this.groups,
            items: this.items,
            analysis: this.analysis
        });
        this.storage.updateToolIndicator();
        StorageManager.checkStorageAndWarn(this.toasts);
    }

    // Load state from localStorage
    loadState() {
        // Check for restore data from history
        const restoreKey = 'restore_pareto';
        const restoreData = localStorage.getItem(restoreKey);
        if (restoreData) {
            try {
                const restored = JSON.parse(restoreData);
                localStorage.removeItem(restoreKey);
                if (restored.data) {
                    this.scoringMethod = restored.data.scoringMethod || SCORING_METHODS.FREQUENCY;
                    this.groups = restored.data.groups || [];
                    this.items = restored.data.items || [];
                    this.analysis = restored.data.analysis || { totalScore: 0, priorityGroupCount: 0, priorityGroupIds: [] };
                    // Update UI
                    this.scoringMethodSelect.value = this.scoringMethod;
                    this.updateImpactSelector();
                    this.updateAnalysis();
                    // Defer toast until after render
                    setTimeout(() => this.toasts.show('Session restored from history', { type: 'success' }), 100);
                    return;
                }
            } catch (e) {
                console.error('Failed to restore from history:', e);
                localStorage.removeItem(restoreKey);
            }
        }

        const state = this.storage.load();
        if (!state) return;

        this.scoringMethod = state.scoringMethod || SCORING_METHODS.FREQUENCY;
        this.paretoThreshold = state.paretoThreshold || CONFIG.PARETO_THRESHOLD;
        this.groups = state.groups || [];
        this.items = state.items || [];
        this.analysis = state.analysis || { totalScore: 0, priorityGroupCount: 0, priorityGroupIds: [] };

        // Update UI
        this.scoringMethodSelect.value = this.scoringMethod;
        this.updateImpactSelector();

        // Recalculate analysis
        this.updateAnalysis();
    }

    // The impact buttons are only for scoring by impact
    updateImpactSelector() {
        this.impactSelector.style.display = this.scoringMethod === SCORING_METHODS.IMPACT ? 'flex' : 'none';
    }
    
    // Handle JSON export
    handleExportJSON() {
        if (this.items.length === 0 && this.groups.length === 0) {
            this.toasts.show('No data to export', { type: 'info' });
            return;
        }

        const metadata = {
            version: 1,
            scoringMethod: this.scoringMethod,
            paretoThreshold: this.paretoThreshold,
            summary: {
                totalGroups: this.groups.length,
                totalItems: this.items.length,
                ungroupedItems: this.items.filter(i => i.type === ITEM_TYPES.UNGROUPED).length,
                priorityGroups: this.analysis.priorityGroupCount
            }
        };

        // Combine groups and items for export
        const exportData = [
            ...this.groups.map(g => ({
                id: g.id,
                text: g.name,
                type: 'group',
                score: g.score || 0,
                percentage: g.percentage || 0,
                isPriority: this.analysis.priorityGroupIds.includes(g.id),
                color: g.color,
                createdAt: g.createdAt || new Date().toISOString()
            })),
            ...this.items.map(i => ({
                id: i.id,
                text: i.text,
                type: i.type,
                groupId: i.groupId || null,
                impact: i.impact || CONFIG.IMPACT_DEFAULT,
                createdAt: i.createdAt || new Date().toISOString()
            }))
        ];

        this.importExportManager.exportToJSON(exportData, metadata);
    }

    // Handle CSV export
    handleExportCSV() {
        if (this.items.length === 0 && this.groups.length === 0) {
            this.toasts.show('No data to export', { type: 'info' });
            return;
        }

        const headers = ['Type', 'Name/Text', 'Score/Impact', 'Percentage', 'Priority', 'Group'];
        
        const exportData = [
            ...this.groups.map(g => ({
                type: 'Group',
                text: g.name,
                score: g.score || 0,
                percentage: (g.percentage || 0).toFixed(1) + '%',
                priority: this.analysis.priorityGroupIds.includes(g.id) ? 'Yes' : 'No',
                group: '-'
            })),
            ...this.items.map(i => {
                const group = this.groups.find(g => g.id === i.groupId);
                return {
                    type: 'Item',
                    text: i.text,
                    score: i.impact || CONFIG.IMPACT_DEFAULT,
                    percentage: '-',
                    priority: '-',
                    group: group ? group.name : 'Ungrouped'
                };
            })
        ];

        const rowMapper = (item) => [
            item.type,
            this.importExportManager.escapeCsvValue(item.text),
            item.score,
            item.percentage,
            item.priority,
            this.importExportManager.escapeCsvValue(item.group)
        ];

        this.importExportManager.exportToCSV(exportData, headers, rowMapper);
    }

    // Handle import
    async handleImport(file) {
        const result = await this.importExportManager.importFromFile(file);
        
        if (!result) {
            return;
        }

        // Create backup
        this.importExportManager.createBackup('pareto_backup', [...this.groups, ...this.items], 3);

        const { items, merge } = result;

        if (merge) {
            // Merge: Add imported items
            const importedGroups = items.filter(i => i.type === 'group');
            const importedItems = items.filter(i => i.type !== 'group');
            
            // Add groups (skip duplicates by name)
            const existingGroupNames = new Set(this.groups.map(g => g.name.toLowerCase()));
            const newGroups = importedGroups
                .filter(g => !existingGroupNames.has(g.text.toLowerCase()))
                .map(g => ({
                    id: this.generateId(),
                    name: g.text,
                    score: 0,
                    percentage: 0,
                    color: this.getNextColor(),
                    createdAt: g.createdAt || new Date().toISOString()
                }));
            
            this.groups = [...this.groups, ...newGroups];
            
            // Create a map from old group IDs to current group IDs for JSON imports
            const oldGroupIdToCurrentId = {};
            importedGroups.forEach(importedGroup => {
                const matchingGroup = this.groups.find(g => g.name.toLowerCase() === importedGroup.text.toLowerCase());
                if (matchingGroup) {
                    oldGroupIdToCurrentId[importedGroup.id] = matchingGroup.id;
                }
            });
            
            // Create a map of group names to IDs for CSV imports
            const groupNameToId = {};
            this.groups.forEach(g => {
                groupNameToId[g.name.toLowerCase()] = g.id;
            });
            
            // Add items
            const existingItemIds = new Set(this.items.map(i => i.id));
            const newItems = importedItems
                .filter(i => !existingItemIds.has(i.id))
                .map(i => {
                    // Find group ID - check JSON groupId first, then CSV groupName
                    let groupId = null;
                    
                    // For JSON imports: map old groupId to current groupId
                    if (i.groupId && oldGroupIdToCurrentId[i.groupId]) {
                        groupId = oldGroupIdToCurrentId[i.groupId];
                    }
                    // For CSV imports: find group by name
                    else if (i.groupName && groupNameToId[i.groupName.toLowerCase()]) {
                        groupId = groupNameToId[i.groupName.toLowerCase()];
                    }
                    
                    return {
                        id: i.id || this.generateId(),
                        text: i.text,
                        groupId: groupId,
                        type: groupId ? ITEM_TYPES.GROUPED : ITEM_TYPES.UNGROUPED,
                        impact: i.impact || CONFIG.IMPACT_DEFAULT,
                        createdAt: i.createdAt || new Date().toISOString()
                    };
                });
            
            this.items = [...this.items, ...newItems];
            
            this.toasts.show(`Imported ${newGroups.length} groups and ${newItems.length} items`, { type: 'success' });
        } else {
            // Replace: Reset and load imported data
            const importedGroups = items.filter(i => i.type === 'group');
            const importedItems = items.filter(i => i.type !== 'group');
            
            // Create mapping from old group IDs to new groups
            const oldGroupIdToNewId = {};
            
            this.groups = importedGroups.map((g, index) => {
                const newId = this.generateId();
                oldGroupIdToNewId[g.id] = newId; // Map old ID to new ID
                
                return {
                    id: newId,
                    name: g.text,
                    score: 0,
                    percentage: 0,
                    color: CONFIG.DEFAULT_COLORS[index % CONFIG.DEFAULT_COLORS.length],
                    createdAt: g.createdAt || new Date().toISOString()
                };
            });
            
            // Create a map of group names to IDs for CSV imports
            const groupNameToId = {};
            this.groups.forEach(g => {
                groupNameToId[g.name.toLowerCase()] = g.id;
            });
            
            this.items = importedItems.map(i => {
                // Find group ID - check JSON groupId first, then CSV groupName
                let groupId = null;
                
                // For JSON imports: map old groupId to new groupId
                if (i.groupId && oldGroupIdToNewId[i.groupId]) {
                    groupId = oldGroupIdToNewId[i.groupId];
                }
                // For CSV imports: find group by name
                else if (i.groupName && groupNameToId[i.groupName.toLowerCase()]) {
                    groupId = groupNameToId[i.groupName.toLowerCase()];
                }
                
                return {
                    id: i.id || this.generateId(),
                    text: i.text,
                    groupId: groupId,
                    type: groupId ? ITEM_TYPES.GROUPED : ITEM_TYPES.UNGROUPED,
                    impact: i.impact || CONFIG.IMPACT_DEFAULT,
                    createdAt: i.createdAt || new Date().toISOString()
                };
            });
            
            this.toasts.show(`Replaced with ${this.groups.length} groups and ${this.items.length} items`, { type: 'success' });
        }

        this.saveState();
        this.updateAnalysis();
        this.render();
    }

    // Validate item structure
    validateItem(item) {
        return item && item.text && typeof item.text === 'string' && item.text.trim().length > 0;
    }

    /**
     * Handle loading sample data
     */
    async handleLoadSample() {
        // Show modal to choose sample type
        const sampleType = await this.showSampleTypeModal();
        if (!sampleType) return; // User cancelled

        // Get sample data
        const sampleData = this.sampleDataManager.getSampleData('pareto', sampleType);
        if (!sampleData) {
            this.toasts.show('Sample data not available', { type: 'error' });
            return;
        }

        // Backup existing data if any
        if (this.items.length > 0 || this.groups.length > 0) {
            this.importExportManager.createBackup('pareto_backup', [...this.groups, ...this.items], 3);
        }

        // Confirm if user has data
        if (this.items.length > 0 || this.groups.length > 0) {
            const confirmed = await ModalManager.confirm(
                `Load ${sampleData.itemCount} sample items?\n\nThis will replace your current data.`,
                {
                    title: 'Load Sample Data',
                    confirmText: 'Load Sample',
                    cancelText: 'Cancel'
                }
            );
            if (!confirmed) return;
        }

        // Sample items name their group, which may have no entry of its own
        const groupNames = new Set();
        for (const entry of sampleData.data) {
            const name = entry.type === 'group' ? entry.group ?? entry.name ?? entry.text : entry.group;
            if (name !== undefined) groupNames.add(name);
        }

        // Create groups
        this.groups = [...groupNames].map((name, index) => ({
            id: this.generateId('group'),
            name,
            score: 0,
            scoreMethod: this.scoringMethod,
            itemCount: 0,
            percentage: 0,
            cumulativePercentage: 0,
            rank: 0,
            isPriority: false,
            customScore: 0,
            color: CONFIG.DEFAULT_COLORS[index % CONFIG.DEFAULT_COLORS.length],
            createdAt: new Date().toISOString()
        }));
        const groupIds = new Map(this.groups.map(g => [g.name, g.id]));

        // Create items
        this.items = sampleData.data.filter(i => i.type !== 'group').map(i => ({
            id: i.id || this.generateId('item'),
            text: i.description || i.text,
            groupId: groupIds.get(i.group) ?? null,
            impact: i.impact || CONFIG.IMPACT_DEFAULT,
            createdAt: i.createdAt || new Date().toISOString()
        }));

        this.saveState();
        this.updateAnalysis();
        this.render();

        const typeName = { 'technical': 'Customer Support Issues', 'everyday': 'Household Time Wasters', 'edge-cases': 'Edge Cases' }[sampleType];
        this.toasts.show(`${typeName} sample loaded! 🎉`, { type: 'success' });
    }

    /**
     * Show modal to choose sample data type
     * @returns {Promise<string|null>} 'technical', 'everyday', 'edge-cases', or null if cancelled
     */
    async showSampleTypeModal() {
        return new Promise((resolve) => {
            // Create modal overlay
            const modal = document.createElement('div');
            modal.className = 'sample-modal-overlay';
            modal.innerHTML = `
                <div class="sample-modal">
                    <h3>Choose Sample Data</h3>
                    <p>Select a sample dataset to see how the Pareto Analysis tool works:</p>
                    <div class="sample-options">
                        <button class="sample-option-btn" data-type="technical">
                            <strong>Technical/Professional</strong>
                            <small>Customer Support Issues</small>
                        </button>
                        <button class="sample-option-btn" data-type="everyday">
                            <strong>Personal/Everyday</strong>
                            <small>Household Time Wasters</small>
                        </button>
                        <button class="sample-option-btn" data-type="edge-cases">
                            <strong>Edge Cases</strong>
                            <small>Special chars, Unicode, long text</small>
                        </button>
                    </div>
                    <button class="sample-cancel-btn">Cancel</button>
                </div>
            `;

            document.body.appendChild(modal);

            // Handle button clicks
            modal.querySelectorAll('.sample-option-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const type = btn.dataset.type;
                    document.body.removeChild(modal);
                    resolve(type);
                });
            });

            modal.querySelector('.sample-cancel-btn').addEventListener('click', () => {
                document.body.removeChild(modal);
                resolve(null);
            });

            // Close on overlay click
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    document.body.removeChild(modal);
                    resolve(null);
                }
            });

            // Close on Escape key
            const handleEscape = (e) => {
                if (e.key === 'Escape') {
                    document.body.removeChild(modal);
                    document.removeEventListener('keydown', handleEscape);
                    resolve(null);
                }
            };
            document.addEventListener('keydown', handleEscape);
        });
    }

    /**
     * Save current state to history
     */
    async handleSaveToHistory() {
        if (this.groups.length === 0 && this.items.length === 0) {
            this.toasts.show('No data to save', { type: 'info' });
            return;
        }

        // Prompt for session title
        const title = await ModalManager.prompt('Enter a title for this session:', '', {
            title: 'Save to History',
            confirmText: 'Save',
            cancelText: 'Cancel'
        });

        if (!title) return; // User cancelled

        // Generate summary
        const priorityGroups = this.groups.filter(g => this.analysis.priorityGroupIds.includes(g.id));
        const summary = this.groups.length > 0
            ? `${this.groups.length} groups, ${this.items.length} items - ${priorityGroups.length} priority groups`
            : `${this.items.length} items`;

        // Save to history
        const session = this.history.saveSession({
            tool: 'pareto',
            title: title.trim(),
            summary: summary,
            data: {
                groups: this.groups,
                items: this.items,
                scoringMethod: this.scoringMethod,
                analysis: this.analysis,
                version: 1
            }
        });

        this.toasts.show('Session saved to history', { type: 'success' });
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    new ParetoAnalyzer();
});
