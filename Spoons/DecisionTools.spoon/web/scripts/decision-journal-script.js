/**
 * Decision Journal
 * Records a decision with what you expect from it and how sure you are, and
 * asks later what happened. A reviewed entry can't be edited any more, so that
 * hindsight doesn't rewrite it.
 */

const CONFIG = {
    STORAGE_KEY: APP_CONFIG.DECISION_JOURNAL.STORAGE_KEY,
    DRAFT_KEY: 'decision_journal_draft',
    REVIEW_DRAFTS_KEY: 'decision_journal_review_drafts',
    BACKUP_KEY: 'decision_journal_backup',
    DEFAULT_CONFIDENCE: 70,
    DEFAULT_REVIEW_MONTHS: 3,
    MIN_REVIEWS_FOR_CALIBRATION: 3
};

const RESULTS = { yes: 'Yes', partly: 'Partly', no: 'No' };
const QUALITIES = { good: 'Good', mixed: 'Mixed', poor: 'Poor' };
const TEXT_FIELDS = ['decision', 'alternatives', 'reasons', 'expected'];

class DecisionJournal {
    constructor() {
        this.entries = [];
        this.editingId = null;    // the entry in the form, if it isn't a new one
        this.reviewingId = null;  // the entry whose review form is open

        this.initializeElements();

        this.logger = new Logger({ prefix: 'DecisionJournal', level: 'INFO' });
        this.themeManager = new ThemeManager('theme');
        this.toasts = new ToastManager({ duration: 3000 });
        this.storage = new StorageManager(CONFIG.STORAGE_KEY, { version: 1 });
        this.helpModalManager = new ModalManager(this.helpModal);
        this.importExportManager = new ImportExportManager({
            appName: 'decision-journal',
            toastManager: this.toasts,
            validateItem: (item) => this.validateEntry(item),
            columnMappings: {
                text: ['decision'],
                alternatives: ['alternatives'],
                reasons: ['reasons'],
                expected: ['expected'],
                confidence: ['confidence'],
                reviewOn: ['review on'],
                recordedAt: ['recorded'],
                outcome: ['outcome'],
                result: ['came true'],
                quality: ['decision quality'],
                reviewedAt: ['reviewed']
            }
        });

        this.themeManager.loadTheme();
        this.setupEventListeners();
        this.loadState();
        this.loadDraft();
        this.loadReviewDraft();
        this.render();
        this.takeOverDecision();
        this.storage.renderToolIndicator('#storage-indicator-container');
    }

    initializeElements() {
        const byId = id => document.getElementById(id);
        this.form = byId('journal-form');
        this.fields = {
            decision: byId('main-input'),
            alternatives: byId('alternatives-input'),
            reasons: byId('reasons-input'),
            expected: byId('expected-input'),
            confidence: byId('confidence-select'),
            reviewOn: byId('review-input')
        };
        this.calendar = byId('review-calendar');
        this.calendarBtn = byId('review-calendar-btn');
        this.formTitle = byId('form-title');
        this.submitBtn = byId('submit-btn');
        this.cancelEditBtn = byId('cancel-edit-btn');
        this.calibrationEl = byId('calibration');
        this.listEl = byId('journal-list');
        this.clearAllBtn = byId('clear-all');
        this.importBtn = byId('import-btn');
        this.importFile = byId('import-file');
        this.exportSelect = byId('export-select');
        this.helpModal = byId('help-modal');
        this.helpToggle = byId('help-toggle');
        this.themeToggle = byId('theme-toggle');
    }

    setupEventListeners() {
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSubmit();
        });
        this.form.addEventListener('input', () => this.saveDraft());
        this.form.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                this.form.requestSubmit();
            }
        });
        this.form.querySelectorAll('[data-months]').forEach(button => {
            button.addEventListener('click', () => {
                this.fields.reviewOn.value = this.formatDay(this.dayInMonths(Number(button.dataset.months)));
                this.saveDraft();
            });
        });
        // A date field shows the date in the Mac's language, which can be
        // American, so it only lends its calendar to the text field
        this.calendarBtn.addEventListener('click', () => {
            const { reviewOn } = this.readForm();
            this.calendar.value = this.isDay(reviewOn) ? reviewOn : '';
            // WebKit closes the calendar when its field loses the focus
            this.calendar.focus();
            this.calendar.showPicker();
        });
        this.calendar.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            this.fields.reviewOn.focus();
        });
        this.calendar.addEventListener('input', () => {
            if (!this.calendar.value) return;
            this.fields.reviewOn.value = this.formatDay(this.calendar.value);
            this.fields.reviewOn.focus();
        });
        this.cancelEditBtn.addEventListener('click', () => this.resetForm());

        this.clearAllBtn.addEventListener('click', () => this.handleClearAll());
        this.importBtn.addEventListener('click', () => this.importFile.click());
        this.importFile.addEventListener('change', (e) => this.handleImportFile(e));
        this.exportSelect.addEventListener('change', (e) => {
            if (e.target.value === 'json') this.handleExportJSON();
            if (e.target.value === 'csv') this.handleExportCSV();
            e.target.value = '';
        });

        this.themeToggle.addEventListener('click', () => this.themeManager.toggleTheme());
        this.helpToggle.addEventListener('click', () => this.helpModalManager.toggle());
        document.addEventListener('keydown', (e) => {
            const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
            if (e.key === '?' && !typing) {
                e.preventDefault();
                this.helpModalManager.toggle();
            }
        });
    }

    // --- Days, as 'YYYY-MM-DD' in local time --------------------------------

    toDay(date) {
        const pad = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    today() {
        return this.toDay(new Date());
    }

    // The same day of a later month, or that month's last day if it is shorter
    dayInMonths(months, from = new Date()) {
        const lastDay = new Date(from.getFullYear(), from.getMonth() + months + 1, 0).getDate();
        return this.toDay(new Date(from.getFullYear(), from.getMonth() + months, Math.min(from.getDate(), lastDay)));
    }

    isDay(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const [year, month, day] = value.split('-').map(Number);
        return this.toDay(new Date(year, month - 1, day)) === value;
    }

    formatDay(day) {
        return this.isDay(day) ? day.split('-').reverse().join('.') : day;
    }

    // A typed DD.MM.YYYY as a day; anything else stays as it is
    parseDay(text) {
        const [, day, month, year] = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})$/) ?? [];
        if (!day) return text;
        return `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    // --- The form -----------------------------------------------------------

    readForm() {
        const values = Object.fromEntries(Object.entries(this.fields).map(([name, field]) => [name, field.value.trim()]));
        return { ...values, confidence: Number(values.confidence), reviewOn: this.parseDay(values.reviewOn) };
    }

    fillForm(values = {}) {
        const defaults = {
            confidence: CONFIG.DEFAULT_CONFIDENCE,
            reviewOn: this.dayInMonths(CONFIG.DEFAULT_REVIEW_MONTHS)
        };
        for (const [name, field] of Object.entries(this.fields)) {
            field.value = values[name] ?? defaults[name] ?? '';
        }
        this.fields.reviewOn.value = this.formatDay(this.fields.reviewOn.value);
        // An imported entry can have a confidence that the menu doesn't offer
        const { confidence } = this.fields;
        if (!confidence.value) {
            const option = document.createElement('option');
            option.value = values.confidence;
            option.textContent = `${values.confidence}%`;
            confidence.append(option);
            confidence.value = values.confidence;
        }
        this.formTitle.textContent = this.editingId ? 'Edit the decision' : 'Record a decision';
        this.submitBtn.textContent = this.editingId ? 'Save changes' : 'Record decision';
        this.cancelEditBtn.hidden = !this.editingId;
    }

    resetForm() {
        this.editingId = null;
        this.fillForm();
        this.saveDraft();
    }

    hasDraft() {
        const values = this.readForm();
        return TEXT_FIELDS.some(name => values[name]);
    }

    // What you typed survives a look at another tool
    saveDraft() {
        if (this.hasDraft()) {
            localStorage.setItem(CONFIG.DRAFT_KEY, JSON.stringify({ ...this.readForm(), editingId: this.editingId }));
        } else {
            localStorage.removeItem(CONFIG.DRAFT_KEY);
        }
    }

    loadDraft() {
        let draft = null;
        try {
            draft = JSON.parse(localStorage.getItem(CONFIG.DRAFT_KEY));
        } catch (error) {
            this.logger.warn('Unreadable draft dropped', error);
        }
        const edited = this.entries.find(entry => entry.id === draft?.editingId);
        this.editingId = edited && !edited.review ? edited.id : null;
        this.fillForm(draft ?? {});
    }

    handleSubmit() {
        const values = this.readForm();
        if (!values.decision || !values.expected || !this.isDay(values.reviewOn)) {
            this.toasts.show('Fill in the decision, what you expect and the review date (DD.MM.YYYY)', { type: 'error' });
            return;
        }

        const existing = this.entries.find(entry => entry.id === this.editingId);
        if (existing) {
            Object.assign(existing, values);
        } else {
            this.entries.push({ id: this.generateId(), ...values, createdAt: new Date().toISOString(), review: null });
        }
        this.saveState();
        this.resetForm();
        this.render();
        this.toasts.show(`${existing ? 'Changes saved' : 'Decision recorded'}. Review on ${this.formatDay(values.reviewOn)}`, { type: 'success' });
    }

    async editEntry(id) {
        const entry = this.entries.find(e => e.id === id);
        if (!entry || entry.review) return;
        if (this.editingId !== id && !await this.mayReplaceDraft()) return;
        this.editingId = id;
        this.fillForm(entry);
        this.saveDraft();
        this.form.scrollIntoView({ block: 'nearest' });
        this.fields.decision.focus();
    }

    async mayReplaceDraft() {
        if (!this.hasDraft()) return true;
        const { decision } = this.readForm();
        return ModalManager.confirm(
            `The form still has an entry you haven't saved${decision ? `: "${decision}"` : ''}. Discard it?`,
            { title: 'Unsaved Entry', confirmText: 'Discard', cancelText: 'Keep' }
        );
    }

    /**
     * Fill the form with the option that "Record decision" in the decision
     * matrix left (recordDecision()). What you expect is still yours to add.
     */
    async takeOverDecision() {
        const key = 'decision_decision-journal';
        const handover = JSON.parse(localStorage.getItem(key));
        if (!handover) return;
        localStorage.removeItem(key);

        if (!await this.mayReplaceDraft()) return;
        const { decision, alternatives, reasons } = handover;
        this.editingId = null;
        this.fillForm({ decision, alternatives, reasons });
        this.saveDraft();
        this.fields.expected.focus();
        this.toasts.show('Taken over from the decision matrix. Add what you expect and how sure you are', { type: 'info', duration: 5000 });
    }

    // --- Reviews ------------------------------------------------------------

    startReview(id) {
        this.reviewingId = this.reviewingId === id ? null : id;
        this.render();
        this.listEl.querySelector('.review-form textarea')?.focus();
    }

    // The unsaved reviews by entry id, the one typed in last at the end
    readReviewDrafts() {
        try {
            return JSON.parse(localStorage.getItem(CONFIG.REVIEW_DRAFTS_KEY)) ?? {};
        } catch (error) {
            this.logger.warn('Unreadable review drafts dropped', error);
            return {};
        }
    }

    writeReviewDrafts(drafts) {
        if (Object.keys(drafts).length > 0) {
            localStorage.setItem(CONFIG.REVIEW_DRAFTS_KEY, JSON.stringify(drafts));
        } else {
            localStorage.removeItem(CONFIG.REVIEW_DRAFTS_KEY);
        }
    }

    // Keep what the review form holds; an empty form leaves no draft
    saveReviewDraft(id, values = {}) {
        const { [id]: previous, ...drafts } = this.readReviewDrafts();
        if (Object.values(values).some(value => value.trim())) drafts[id] = values;
        this.writeReviewDrafts(drafts);
    }

    // Only an entry that still awaits its review can have a draft of it
    pruneReviewDrafts() {
        const open = new Set(this.entries.filter(entry => !entry.review).map(entry => entry.id));
        this.writeReviewDrafts(Object.fromEntries(Object.entries(this.readReviewDrafts()).filter(([id]) => open.has(id))));
    }

    // Open the review again that you were in the middle of
    loadReviewDraft() {
        this.pruneReviewDrafts();
        this.reviewingId = Object.keys(this.readReviewDrafts()).at(-1) ?? null;
    }

    cancelReview(id) {
        this.saveReviewDraft(id);
        this.reviewingId = null;
        this.render();
    }

    saveReview(id, { outcome, result, quality }) {
        const entry = this.entries.find(e => e.id === id);
        if (!entry || entry.review) return;
        if (!outcome.trim() || !RESULTS[result] || !QUALITIES[quality]) {
            this.toasts.show('Say what happened and answer both questions', { type: 'error' });
            return;
        }
        entry.review = { outcome: outcome.trim(), result, quality, reviewedAt: new Date().toISOString() };
        this.reviewingId = null;
        this.saveState();
        // The form may hold this entry, which can't be edited any more
        if (this.editingId === id) this.resetForm();
        this.render();
        this.toasts.show('Review saved', { type: 'success' });
    }

    isDue(entry) {
        return !entry.review && entry.reviewOn <= this.today();
    }

    // Due reviews first, then open ones by date, then the reviewed, newest first
    getSections() {
        const byReviewDay = (a, b) => a.reviewOn.localeCompare(b.reviewOn);
        return [
            { title: 'Due for review', entries: this.entries.filter(e => this.isDue(e)).sort(byReviewDay) },
            { title: 'Open', entries: this.entries.filter(e => !e.review && !this.isDue(e)).sort(byReviewDay) },
            {
                title: 'Reviewed',
                entries: this.entries.filter(e => e.review)
                    .sort((a, b) => b.review.reviewedAt.localeCompare(a.review.reviewedAt))
            }
        ].filter(section => section.entries.length > 0);
    }

    /**
     * How often expectations came true at each confidence, highest first.
     * Empty until there are enough reviews to say anything.
     */
    getCalibration() {
        const reviewed = this.entries.filter(entry => entry.review);
        if (reviewed.length < CONFIG.MIN_REVIEWS_FOR_CALIBRATION) return [];
        const levels = [...new Set(reviewed.map(entry => entry.confidence))].sort((a, b) => b - a);
        return levels.map(confidence => {
            const results = reviewed.filter(e => e.confidence === confidence).map(e => e.review.result);
            return {
                confidence,
                total: results.length,
                right: results.filter(result => result === 'yes').length,
                partly: results.filter(result => result === 'partly').length
            };
        });
    }

    describeCalibration({ confidence, total, right, partly }) {
        return `${confidence}% sure: came true ${right} of ${total} ${total === 1 ? 'time' : 'times'}${partly ? `, partly ${partly}` : ''}`;
    }

    // --- Rendering ----------------------------------------------------------

    // An element with text and children. Nothing here goes through innerHTML,
    // so what you type is never read as HTML.
    element(tag, { className = '', text, ...properties } = {}, ...children) {
        const element = document.createElement(tag);
        Object.assign(element, { className, ...properties });
        if (text !== undefined) element.textContent = text;
        element.append(...children.filter(Boolean));
        return element;
    }

    button(text, className, onClick) {
        const button = this.element('button', { type: 'button', className, text });
        button.addEventListener('click', onClick);
        return button;
    }

    render() {
        const calibration = this.getCalibration();
        this.calibrationEl.hidden = calibration.length === 0;
        this.calibrationEl.replaceChildren(
            this.element('h2', { text: 'How sure, how right' }),
            this.element('ul', {}, ...calibration.map(level => this.element('li', { text: this.describeCalibration(level) })))
        );

        const sections = this.getSections();
        this.listEl.replaceChildren(...sections.map(({ title, entries }) =>
            this.element('section', { className: 'journal-section' },
                this.element('h2', { text: `${title} (${entries.length})` }),
                ...entries.map(entry => this.renderEntry(entry)))));
        if (sections.length === 0) {
            this.listEl.append(this.element('p', { className: 'journal-empty', text: 'No decisions recorded yet' }));
        }
    }

    renderEntry(entry) {
        const { review } = entry;
        const detail = (label, value) => value && this.element('p', { className: 'journal-detail' },
            this.element('strong', { text: `${label}: ` }), value);
        const when = review
            ? `Reviewed ${this.formatDay(this.toDay(new Date(review.reviewedAt)))}`
            : `Review on ${this.formatDay(entry.reviewOn)}`;

        return this.element('article', { className: `journal-entry${this.isDue(entry) ? ' due' : ''}` },
            this.element('div', { className: 'journal-entry-header' },
                this.element('h3', { text: entry.decision }),
                this.element('span', {
                    className: 'journal-meta',
                    text: `${entry.confidence}% sure · Recorded ${this.formatDay(this.toDay(new Date(entry.createdAt)))} · ${when}`
                })),
            detail('Instead of', entry.alternatives),
            detail('Because', entry.reasons),
            detail('Expected', entry.expected),
            review && detail('What happened', review.outcome),
            review && detail('Came true', RESULTS[review.result]),
            review && detail('Decision, knowing only what I knew then', QUALITIES[review.quality]),
            this.element('div', { className: 'journal-actions' },
                !review && this.button('Review', 'btn-text review-btn', () => this.startReview(entry.id)),
                !review && this.button('Edit', 'btn-text edit-btn', () => this.editEntry(entry.id)),
                this.button('Delete', 'btn-text delete-entry-btn', () => this.deleteEntry(entry.id))),
            !review && this.reviewingId === entry.id && this.renderReviewForm(entry));
    }

    renderReviewForm(entry) {
        const choice = (name, label, options) => this.element('label', { className: 'journal-field' }, label,
            this.element('select', { name, required: true },
                this.element('option', { value: '', text: 'Choose…' }),
                ...Object.entries(options).map(([value, text]) => this.element('option', { value, text }))));
        const form = this.element('form', { className: 'review-form' },
            this.element('label', { className: 'journal-field' }, 'What happened?',
                this.element('textarea', { name: 'outcome', rows: 2, maxLength: 2000, required: true })),
            this.element('div', { className: 'journal-row' },
                choice('result', 'Did it turn out as expected?', RESULTS),
                choice('quality', 'Was the decision good, knowing only what you knew then?', QUALITIES)),
            this.element('p', { className: 'journal-hint', text: 'After saving, the entry can no longer be edited.' }),
            this.element('div', { className: 'journal-actions' },
                this.element('button', { type: 'submit', className: 'btn-primary', text: 'Save review' }),
                this.button('Cancel', 'btn-text', () => this.cancelReview(entry.id))));
        const values = () => Object.fromEntries(new FormData(form));
        for (const [name, value] of Object.entries(this.readReviewDrafts()[entry.id] ?? {})) {
            form.querySelector(`[name="${name}"]`).value = value;
        }
        form.addEventListener('input', () => this.saveReviewDraft(entry.id, values()));
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveReview(entry.id, values());
        });
        return form;
    }

    // --- Data ---------------------------------------------------------------

    async deleteEntry(id) {
        const entry = this.entries.find(e => e.id === id);
        if (!entry) return;
        const sure = await ModalManager.confirm(`Delete "${entry.decision}"?`,
            { title: 'Delete Decision', confirmText: 'Delete', cancelText: 'Cancel' });
        if (!sure) return;
        this.entries = this.entries.filter(e => e.id !== id);
        this.saveState();
        if (this.editingId === id) this.resetForm();
        this.render();
    }

    async handleClearAll() {
        if (this.entries.length === 0) {
            this.toasts.show('Nothing to clear', { type: 'info' });
            return;
        }
        const count = this.entries.length;
        const sure = await ModalManager.confirm(
            `Delete ${count === 1 ? 'the recorded decision' : `all ${count} decisions`}, including the reviews?`,
            { title: 'Clear All', confirmText: 'Delete All', cancelText: 'Cancel' });
        if (!sure) return;
        this.replaceEntries([]);
        this.toasts.show('All decisions deleted', { type: 'success' });
    }

    replaceEntries(entries) {
        if (this.entries.length > 0) {
            this.importExportManager.createBackup(CONFIG.BACKUP_KEY, this.entries, 3);
        }
        this.entries = entries;
        this.reviewingId = null;
        this.saveState();
        if (this.editingId) this.resetForm();
        this.render();
    }

    validateEntry(item) {
        const decision = item?.decision ?? item?.text;
        return typeof decision === 'string' && decision.trim() !== '';
    }

    // An imported entry, with everything missing or invalid set to a default
    normalizeEntry(item) {
        // The CSV export puts ' before a value that starts like a formula
        const text = value => (typeof value === 'string' ? value.trim().replace(/^'(?=[=+\-@])/, '') : '');
        const time = value => (value && !isNaN(new Date(value)) ? new Date(value).toISOString() : null);
        const keyOf = (options, value) => Object.keys(options).find(key => key === text(value).toLowerCase());

        const createdAt = time(item.recordedAt) ?? time(item.createdAt) ?? new Date().toISOString();
        const confidence = Math.round(parseFloat(item.confidence));
        const review = item.review ?? item;
        const result = keyOf(RESULTS, review.result);
        return {
            id: this.generateId(),
            decision: text(item.decision ?? item.text),
            alternatives: text(item.alternatives),
            reasons: text(item.reasons),
            expected: text(item.expected),
            confidence: confidence >= 0 && confidence <= 100 ? confidence : CONFIG.DEFAULT_CONFIDENCE,
            reviewOn: this.isDay(text(item.reviewOn))
                ? text(item.reviewOn) : this.dayInMonths(CONFIG.DEFAULT_REVIEW_MONTHS, new Date(createdAt)),
            createdAt,
            review: result ? {
                outcome: text(review.outcome),
                result,
                quality: keyOf(QUALITIES, review.quality) ?? 'mixed',
                reviewedAt: time(review.reviewedAt) ?? new Date().toISOString()
            } : null
        };
    }

    async handleImportFile(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const result = await this.importExportManager.importFromFile(file);
        event.target.value = '';
        if (!result) return;

        const imported = result.items.map(item => this.normalizeEntry(item));
        if (!result.merge) {
            this.replaceEntries(imported);
            this.toasts.show(`Replaced with ${imported.length} ${imported.length === 1 ? 'decision' : 'decisions'}`, { type: 'success' });
            return;
        }
        // The same decision recorded at the same moment is the same entry
        const key = entry => `${entry.createdAt} ${entry.decision}`;
        const known = new Set(this.entries.map(key));
        const added = imported.filter(entry => !known.has(key(entry)));
        this.entries = [...this.entries, ...added];
        this.saveState();
        this.render();
        const skipped = imported.length - added.length;
        this.toasts.show(`Imported ${added.length} ${added.length === 1 ? 'decision' : 'decisions'}${skipped ? `. Already there: ${skipped}` : ''}`, { type: 'success' });
    }

    handleExportJSON() {
        if (this.entries.length === 0) {
            this.toasts.show('No decisions to export', { type: 'info' });
            return;
        }
        this.importExportManager.exportToJSON(this.entries, { version: 1 });
    }

    handleExportCSV() {
        if (this.entries.length === 0) {
            this.toasts.show('No decisions to export', { type: 'info' });
            return;
        }
        const headers = ['Decision', 'Alternatives', 'Reasons', 'Expected', 'Confidence', 'Review on', 'Recorded',
            'Outcome', 'Came true', 'Decision quality', 'Reviewed'];
        // The import reads one line per entry, so line breaks become spaces
        const cell = value => this.importExportManager.escapeCsvValue(String(value ?? '').replace(/\s*\n\s*/g, ' '));
        this.importExportManager.exportToCSV(this.entries, headers, entry => [
            entry.decision, entry.alternatives, entry.reasons, entry.expected, entry.confidence, entry.reviewOn,
            entry.createdAt, entry.review?.outcome, RESULTS[entry.review?.result], QUALITIES[entry.review?.quality],
            entry.review?.reviewedAt
        ].map(cell));
    }

    generateId() {
        return `decision_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    }

    saveState() {
        this.storage.save({ entries: this.entries });
        this.pruneReviewDrafts();
        this.storage.updateToolIndicator();
        StorageManager.checkStorageAndWarn(this.toasts);
    }

    loadState() {
        this.entries = this.storage.load()?.entries ?? [];
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new DecisionJournal();
});
