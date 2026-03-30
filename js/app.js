// === Modular Study Guide App ===
// Reads guide-registry.json -> per-guide sections.json -> individual data files
// Delegates rendering to type-specific renderers

let guideRegistry = null;   // All available guides
let activeGuide = null;     // Currently loaded guide
let activeSections = [];    // Sections for active guide
let sectionDataCache = {};  // Cached section data { sectionId: data }
let userAnswers = {};       // { quizId: { qId: 'B', ... } }
let userScores = {};        // { quizId: { score: 8, total: 10, submitted: true } }

// Renderer registry - maps section types to renderer objects
const renderers = {
    'case-study': typeof CaseStudyRenderer !== 'undefined' ? CaseStudyRenderer : null,
    'question-set': typeof QuestionSetRenderer !== 'undefined' ? QuestionSetRenderer : null,
    'reference': typeof ReferenceRenderer !== 'undefined' ? ReferenceRenderer : null
};

// === Initialization ===
document.addEventListener('DOMContentLoaded', async () => {
    loadSavedState();
    await loadGuideRegistry();
    if (guideRegistry && guideRegistry.guides.length > 0) {
        renderHome();
        // Auto-load first active guide
        const firstActive = guideRegistry.guides.find(g => g.status === 'active');
        if (firstActive) {
            await loadGuide(firstActive.guideId);
        }
    }
});

// === Data Loading ===
async function loadGuideRegistry() {
    try {
        const resp = await fetch('data/guide-registry.json');
        guideRegistry = await resp.json();
    } catch (err) {
        // Fallback to legacy studies.json
        try {
            const resp = await fetch('data/studies.json');
            const legacy = await resp.json();
            guideRegistry = convertLegacyData(legacy);
        } catch (err2) {
            document.getElementById('app').innerHTML = `
                <div class="card">
                    <h2>Error Loading Study Data</h2>
                    <p>Could not load guide-registry.json or studies.json.</p>
                    <p style="color: var(--text-muted);">${err.message}</p>
                </div>`;
        }
    }
}

function convertLegacyData(legacy) {
    // Convert old monolithic format to registry format for backward compat
    return {
        guides: [{
            guideId: 'are-pm',
            guideName: 'ARE 5.0 - Project Management',
            exam: 'ARE 5.0',
            division: 'Project Management',
            description: 'Case studies and practice questions',
            status: 'active',
            _legacyData: legacy
        }]
    };
}

async function loadGuide(guideId) {
    const guide = guideRegistry.guides.find(g => g.guideId === guideId);
    if (!guide) return;

    activeGuide = guide;

    // Handle legacy data
    if (guide._legacyData) {
        activeSections = guide._legacyData.caseStudies.map((cs, i) => ({
            sectionId: cs.id,
            type: 'case-study',
            title: `Case Study ${cs.number}: ${cs.title}`,
            description: cs.focusAreas.join(', '),
            dataFile: null,
            order: i + 2,
            status: 'active',
            _data: cs
        }));
        activeSections.unshift({
            sectionId: 'overview',
            type: 'reference',
            title: 'Division Overview',
            dataFile: null,
            order: 1,
            status: 'active',
            _data: { content: guide._legacyData.meta }
        });
        buildGuideNav();
        return;
    }

    // Load sections manifest
    try {
        const resp = await fetch(guide.sectionsFile);
        const manifest = await resp.json();
        activeSections = manifest.sections
            .filter(s => s.status === 'active')
            .sort((a, b) => a.order - b.order);
        buildGuideNav();
    } catch (err) {
        console.error(`Failed to load sections for ${guideId}:`, err);
    }
}

async function loadSectionData(section) {
    // Return cached data
    if (sectionDataCache[section.sectionId]) {
        return sectionDataCache[section.sectionId];
    }

    // Return inline legacy data
    if (section._data) {
        sectionDataCache[section.sectionId] = section._data;
        return section._data;
    }

    // Fetch from file
    try {
        const resp = await fetch(section.dataFile);
        const data = await resp.json();
        sectionDataCache[section.sectionId] = data;
        return data;
    } catch (err) {
        console.error(`Failed to load section data: ${section.dataFile}`, err);
        return null;
    }
}

// === Navigation ===
function buildGuideNav() {
    const nav = document.getElementById('main-nav');
    nav.innerHTML = '';

    // Home button
    const homeBtn = document.createElement('button');
    homeBtn.className = 'nav-btn active';
    homeBtn.dataset.view = 'home';
    homeBtn.textContent = 'Home';
    homeBtn.addEventListener('click', () => showHome());
    nav.appendChild(homeBtn);

    // Section buttons
    activeSections.forEach(section => {
        const btn = document.createElement('button');
        btn.className = 'nav-btn';
        btn.dataset.view = section.sectionId;
        // Shorten labels for nav
        if (section.type === 'case-study') {
            const match = section.title.match(/Case Study (\d)/);
            btn.textContent = match ? `Case Study ${match[1]}` : section.title;
        } else if (section.type === 'reference') {
            btn.textContent = section.title;
        } else {
            btn.textContent = section.title;
        }
        btn.addEventListener('click', () => showSection(section.sectionId));
        nav.appendChild(btn);
    });

    // Results button
    const resultsBtn = document.createElement('button');
    resultsBtn.className = 'nav-btn';
    resultsBtn.dataset.view = 'results';
    resultsBtn.textContent = 'My Results';
    resultsBtn.addEventListener('click', () => showResults());
    nav.appendChild(resultsBtn);
}

function setActiveNav(viewId) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
    if (btn) btn.classList.add('active');
}

function showHome() {
    setActiveNav('home');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-home').classList.add('active');
    window.scrollTo(0, 0);
}

async function showSection(sectionId) {
    setActiveNav(sectionId);
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

    // Get or create view container
    let viewEl = document.getElementById(`view-${sectionId}`);
    if (!viewEl) {
        viewEl = document.createElement('div');
        viewEl.id = `view-${sectionId}`;
        viewEl.className = 'view';
        document.getElementById('app').appendChild(viewEl);
    }
    viewEl.classList.add('active');
    viewEl.innerHTML = '<div class="loading">Loading...</div>';

    const section = activeSections.find(s => s.sectionId === sectionId);
    if (!section) return;

    const data = await loadSectionData(section);
    if (!data) {
        viewEl.innerHTML = '<div class="card"><p>Failed to load section data.</p></div>';
        return;
    }

    const renderer = renderers[section.type];
    if (renderer) {
        renderer.render(data, viewEl, { answers: userAnswers, scores: userScores });
    } else {
        viewEl.innerHTML = `<div class="card"><h2>${section.title}</h2><p>No renderer available for type: ${section.type}</p></div>`;
    }

    window.scrollTo(0, 0);
}

function showResults() {
    setActiveNav('results');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-results').classList.add('active');
    updateResultsView();
    window.scrollTo(0, 0);
}

// === Home Page ===
function renderHome() {
    const homeEl = document.getElementById('view-home');
    if (!homeEl || !guideRegistry) return;

    const guides = guideRegistry.guides.filter(g => g.status === 'active');

    homeEl.innerHTML = `
        <div class="card welcome-card">
            <h2>ARE 5.0 <span class="accent">Project Management</span> Study Guide</h2>
            <p>This study guide contains interactive case studies and practice questions designed to prepare you for the ARE 5.0 Project Management division.</p>

            <div class="content-areas">
                <h3>ARE 5.0 PM Content Areas</h3>
                <div class="area-grid">
                    <div class="area-item"><span class="tag tag-RM">RM</span> Resource Management <span class="weight">~18%</span></div>
                    <div class="area-item"><span class="tag tag-WP">WP</span> Project Work Planning <span class="weight">~22%</span></div>
                    <div class="area-item"><span class="tag tag-CO">CO</span> Contracts <span class="weight">~24%</span></div>
                    <div class="area-item"><span class="tag tag-RK">RK</span> Risk Management <span class="weight">~18%</span></div>
                    <div class="area-item"><span class="tag tag-PE">PE</span> Project Execution <span class="weight">~18%</span></div>
                </div>
            </div>

            <div class="how-to-study">
                <h3>How to Study</h3>
                <ol>
                    <li><strong>Read the scenario</strong> carefully &mdash; take notes on key dates, dollar amounts, and relationships</li>
                    <li><strong>Study each supporting document</strong> &mdash; highlight terms, conditions, and deadlines</li>
                    <li><strong>Attempt all 10 questions</strong> without looking at answers</li>
                    <li><strong>Submit &amp; review</strong> &mdash; focus on the reasoning, not just the correct letter</li>
                    <li><strong>Re-read any AIA contract sections</strong> you found unfamiliar</li>
                </ol>
                <p class="time-target">Time per case study: ~60-90 minutes</p>
            </div>
        </div>

        <div class="case-study-cards" id="section-cards"></div>

        <div class="card key-docs">
            <h3>Key AIA Documents Referenced</h3>
            <table>
                <tr><th>Document</th><th>Title</th><th>Relevance</th></tr>
                <tr><td><strong>B101-2017</strong></td><td>Owner-Architect Agreement</td><td>Scope, compensation, responsibilities</td></tr>
                <tr><td><strong>A101-2017</strong></td><td>Owner-Contractor Agreement</td><td>Contractor obligations, payment terms</td></tr>
                <tr><td><strong>A201-2017</strong></td><td>General Conditions</td><td>Roles, change orders, claims, insurance</td></tr>
                <tr><td><strong>G701-2017</strong></td><td>Change Order</td><td>Formalizing scope/cost/time changes</td></tr>
                <tr><td><strong>G702/G703</strong></td><td>Application for Payment</td><td>Contractor pay requests, schedule of values</td></tr>
            </table>
        </div>
    `;

    homeEl.classList.add('active');
}

// Build section cards after sections are loaded
function buildSectionCards() {
    const cardsEl = document.getElementById('section-cards');
    if (!cardsEl) return;

    const caseStudies = activeSections.filter(s => s.type === 'case-study');
    cardsEl.innerHTML = caseStudies.map((s, i) => {
        const diffClass = (s.difficulty === 'E-M') ? 'em' : 'mh';
        return `
            <div class="card cs-preview" onclick="showSection('${s.sectionId}')">
                <div class="cs-number">${i + 1}</div>
                <div class="cs-info">
                    <h3>${s.title}</h3>
                    <div class="cs-meta">
                        ${s.difficulty ? `<span class="difficulty difficulty-${diffClass}">Difficulty: ${s.difficulty}</span>` : ''}
                        <span class="focus">${s.description || ''}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Override buildGuideNav to also build section cards
const _origBuildGuideNav = buildGuideNav;
buildGuideNav = function() {
    _origBuildGuideNav();
    buildSectionCards();
};

// === Quiz Interaction (global functions called by onclick) ===
function selectOption(quizId, qId, letter, isSubmitted) {
    if (isSubmitted) return;

    document.querySelectorAll(`[data-question="${qId}"]`).forEach(opt => {
        opt.classList.remove('selected');
    });

    const selected = document.querySelector(`[data-question="${qId}"][data-letter="${letter}"]`);
    if (selected) selected.classList.add('selected');

    if (!userAnswers[quizId]) userAnswers[quizId] = {};
    userAnswers[quizId][qId] = letter;
    saveState();
}

function submitQuiz(quizId) {
    // Find the questions for this quiz
    const section = activeSections.find(s => {
        const data = sectionDataCache[s.sectionId];
        return data && (data.id === quizId || s.sectionId === quizId);
    });

    if (!section) return;
    const data = sectionDataCache[section.sectionId];
    const questions = data.questions || [];
    const answers = userAnswers[quizId] || {};
    const answered = Object.keys(answers).length;

    if (answered < questions.length) {
        if (!confirm(`You've answered ${answered} of ${questions.length} questions. Submit anyway?`)) {
            return;
        }
    }

    let correct = 0;
    questions.forEach(q => {
        if (answers[q.id] === q.correctAnswer) correct++;
    });

    userScores[quizId] = { score: correct, total: questions.length, submitted: true };
    saveState();

    // Re-render the section to show results
    showSection(section.sectionId);
}

function resetQuiz(quizId) {
    if (!confirm('Reset all answers for this section? Your previous answers will be cleared.')) return;

    delete userAnswers[quizId];
    delete userScores[quizId];
    saveState();

    // Find and re-render
    const section = activeSections.find(s => {
        const data = sectionDataCache[s.sectionId];
        return data && (data.id === quizId || s.sectionId === quizId);
    });
    if (section) showSection(section.sectionId);
}

function clearQuiz(quizId) {
    delete userAnswers[quizId];
    saveState();
    document.querySelectorAll('.option-item').forEach(opt => {
        opt.classList.remove('selected', 'correct', 'incorrect', 'was-correct');
    });
}

// === Results View ===
function updateResultsView() {
    const content = document.getElementById('results-content');
    if (!content) return;

    const caseStudies = activeSections.filter(s => s.type === 'case-study');
    const hasAnyScores = Object.keys(userScores).length > 0;

    if (!hasAnyScores) {
        content.innerHTML = `
            <p style="color: var(--text-muted);">Complete case study quizzes to see your results here.</p>
            <div class="results-grid" style="margin-top: 1.5rem;">
                ${caseStudies.map(s => `
                    <div class="card result-card">
                        <div class="result-score score-none">--</div>
                        <div class="result-info">
                            <h4>${s.title}</h4>
                            <p>Not attempted yet</p>
                        </div>
                        <div class="result-actions">
                            <button class="btn btn-secondary" onclick="showSection('${s.sectionId}')">Start</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
        return;
    }

    let totalCorrect = 0, totalQuestions = 0;
    const tagStats = {};

    caseStudies.forEach(s => {
        const data = sectionDataCache[s.sectionId];
        if (!data) return;
        const quizId = data.id || s.sectionId;
        const score = userScores[quizId];
        if (score?.submitted) {
            totalCorrect += score.score;
            totalQuestions += score.total;

            const answers = userAnswers[quizId] || {};
            (data.questions || []).forEach(q => {
                if (!tagStats[q.tag]) tagStats[q.tag] = { correct: 0, total: 0 };
                tagStats[q.tag].total++;
                if (answers[q.id] === q.correctAnswer) tagStats[q.tag].correct++;
            });
        }
    });

    content.innerHTML = `
        ${totalQuestions > 0 ? renderScoreCard(totalCorrect, totalQuestions) : ''}

        ${Object.keys(tagStats).length > 0 ? `
            <div class="card">
                <h3>Performance by Content Area</h3>
                <div style="margin-top: 1rem;">
                    ${Object.entries(tagStats).map(([tag, stats]) => {
                        const pct = Math.round((stats.correct / stats.total) * 100);
                        return `
                            <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem;">
                                <span class="tag tag-${tag}" style="width: 36px; text-align: center;">${tag}</span>
                                <div style="flex: 1; background: var(--bg); border-radius: 4px; height: 24px; overflow: hidden;">
                                    <div style="height: 100%; width: ${pct}%; background: ${pct >= 80 ? 'var(--success)' : pct >= 60 ? 'var(--warning)' : 'var(--error)'}; border-radius: 4px;"></div>
                                </div>
                                <span style="width: 80px; text-align: right; font-size: 0.9rem; font-weight: 600;">${stats.correct}/${stats.total} (${pct}%)</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : ''}

        <div class="results-grid">
            ${caseStudies.map(s => {
                const data = sectionDataCache[s.sectionId];
                const quizId = data?.id || s.sectionId;
                const score = userScores[quizId];
                const scoreClass = score?.submitted ? (score.score >= 9 ? 'score-high' : score.score >= 7 ? 'score-mid' : 'score-low') : 'score-none';
                return `
                    <div class="card result-card">
                        <div class="result-score ${scoreClass}">${score?.submitted ? score.score + '/' + score.total : '--'}</div>
                        <div class="result-info">
                            <h4>${s.title}</h4>
                            <p>${score?.submitted ? `${Math.round((score.score / score.total) * 100)}% correct` : 'Not attempted yet'}</p>
                        </div>
                        <div class="result-actions">
                            <button class="btn btn-secondary" onclick="showSection('${s.sectionId}')">${score?.submitted ? 'Review' : 'Start'}</button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>

        <div class="btn-group" style="justify-content: center;">
            <button class="btn btn-secondary" onclick="resetAllScores()">Reset All Scores</button>
        </div>
    `;
}

function renderScoreCard(score, total) {
    const pct = Math.round((score / total) * 100);
    let scoreClass, assessment;
    if (score >= 9) { scoreClass = 'score-high'; assessment = 'Exam-ready for this topic area'; }
    else if (score >= 7) { scoreClass = 'score-mid'; assessment = 'Strong understanding; review missed concepts'; }
    else if (score >= 5) { scoreClass = 'score-mid'; assessment = 'Good foundation; focus on cross-referencing skills'; }
    else { scoreClass = 'score-low'; assessment = 'Review AIA contract documents and ARE PM content areas'; }

    return `
        <div class="score-card">
            <div class="score-number ${scoreClass}">${score}/${total}</div>
            <div class="score-label">${pct}% Correct</div>
            <div class="score-assessment">${assessment}</div>
        </div>
    `;
}

function resetAllScores() {
    if (!confirm('Reset all scores and answers? This cannot be undone.')) return;
    userAnswers = {};
    userScores = {};
    sectionDataCache = {};
    saveState();
    updateResultsView();
}

// === Persistence ===
function saveState() {
    try {
        localStorage.setItem('are-study-answers', JSON.stringify(userAnswers));
        localStorage.setItem('are-study-scores', JSON.stringify(userScores));
    } catch (e) { /* localStorage not available */ }
}

function loadSavedState() {
    try {
        const a = localStorage.getItem('are-study-answers');
        const s = localStorage.getItem('are-study-scores');
        if (a) userAnswers = JSON.parse(a);
        if (s) userScores = JSON.parse(s);
    } catch (e) { /* localStorage not available */ }
}

// === Global navigation helper ===
function navigateTo(viewId) {
    const section = activeSections.find(s => s.sectionId === viewId);
    if (section) {
        showSection(viewId);
    } else if (viewId === 'home') {
        showHome();
    } else if (viewId === 'results') {
        showResults();
    }
}
