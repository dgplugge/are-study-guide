// === ARE Study Guide App ===

let studyData = null;
let userAnswers = {}; // { cs1: { q1: 'B', q2: 'A', ... }, ... }
let userScores = {}; // { cs1: { score: 8, total: 10, submitted: true }, ... }

// === Initialization ===
document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    setupNavigation();
    loadSavedState();
    renderAllCaseStudies();
    updateResultsView();
});

async function loadData() {
    try {
        const resp = await fetch('data/studies.json');
        studyData = await resp.json();
    } catch (err) {
        document.getElementById('app').innerHTML = `
            <div class="card">
                <h2>Error Loading Study Data</h2>
                <p>Could not load studies.json. Make sure the file exists in the data/ folder.</p>
                <p style="color: var(--text-muted); font-size: 0.9rem;">${err.message}</p>
            </div>`;
    }
}

// === Navigation ===
function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            navigateTo(btn.dataset.view);
        });
    });
}

function navigateTo(viewId) {
    // Update nav
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const navBtn = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');

    // Update views
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const view = document.getElementById(`view-${viewId}`);
    if (view) view.classList.add('active');

    // Scroll to top
    window.scrollTo(0, 0);

    // Update results if navigating there
    if (viewId === 'results') updateResultsView();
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
        const savedAnswers = localStorage.getItem('are-study-answers');
        const savedScores = localStorage.getItem('are-study-scores');
        if (savedAnswers) userAnswers = JSON.parse(savedAnswers);
        if (savedScores) userScores = JSON.parse(savedScores);
    } catch (e) { /* localStorage not available */ }
}

// === Render Case Studies ===
function renderAllCaseStudies() {
    if (!studyData) return;
    studyData.caseStudies.forEach(cs => renderCaseStudy(cs));
}

function renderCaseStudy(cs) {
    const container = document.getElementById(`view-${cs.id}`);
    if (!container) return;

    const isSubmitted = userScores[cs.id]?.submitted;

    container.innerHTML = `
        <div class="cs-header card">
            <h2>Case Study ${cs.number}: ${cs.title}</h2>
            <p class="cs-subtitle">"${cs.subtitle}"</p>
            <div class="cs-meta" style="justify-content: center;">
                <span class="difficulty difficulty-${cs.difficulty === 'E-M' ? 'em' : 'mh'}">Difficulty: ${cs.difficulty}</span>
                <span class="focus">${cs.focusAreas.join(' | ')}</span>
            </div>
        </div>

        <div class="section-tabs" id="tabs-${cs.id}">
            <button class="section-tab active" data-section="scenario">Scenario</button>
            ${cs.documents.map((doc, i) => `<button class="section-tab" data-section="doc${i}">${doc.title.replace(/^Document [A-Z]: /, 'Doc ' + String.fromCharCode(65 + i) + ': ').split(':')[0].replace('Doc ', 'Doc ')}</button>`).join('')}
            <button class="section-tab" data-section="questions">Questions (${cs.questions.length})</button>
        </div>

        <div class="section-content active" id="${cs.id}-scenario">
            <div class="card doc-content">${cs.scenario}</div>
        </div>

        ${cs.documents.map((doc, i) => `
            <div class="section-content" id="${cs.id}-doc${i}">
                <div class="card">
                    <h3>${doc.title}</h3>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 1rem;">${doc.subtitle}</p>
                    <div class="doc-content">${doc.content}</div>
                </div>
            </div>
        `).join('')}

        <div class="section-content" id="${cs.id}-questions">
            <div class="card" style="background: transparent; border: none; padding: 0;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                    <h3>Questions</h3>
                    <p style="color: var(--text-muted); font-size: 0.88rem;">Answer all 10 questions, then submit to check your answers.</p>
                </div>
                ${cs.questions.map(q => renderQuestion(cs.id, q, isSubmitted)).join('')}
                <div class="btn-group" id="quiz-actions-${cs.id}">
                    ${isSubmitted ? `
                        <button class="btn btn-secondary" onclick="resetQuiz('${cs.id}')">Retake Quiz</button>
                    ` : `
                        <button class="btn btn-primary" id="submit-${cs.id}" onclick="submitQuiz('${cs.id}')">Submit Answers</button>
                        <button class="btn btn-secondary" onclick="clearQuiz('${cs.id}')">Clear All</button>
                    `}
                </div>
            </div>
        </div>
    `;

    // Setup tabs
    setupTabs(cs.id);

    // Restore selections if previously answered
    if (userAnswers[cs.id]) {
        Object.entries(userAnswers[cs.id]).forEach(([qId, letter]) => {
            const option = container.querySelector(`[data-question="${qId}"][data-letter="${letter}"]`);
            if (option) option.classList.add('selected');
        });
    }

    // If submitted, show results
    if (isSubmitted) {
        showQuizResults(cs.id);
    }
}

function renderQuestion(csId, q, isSubmitted) {
    return `
        <div class="question-block" id="qblock-${q.id}">
            <div class="question-header">
                <span class="q-number">Q${q.number}</span>
                <span class="tag tag-${q.tag}">${q.tag}</span>
                <span class="diff-tag diff-${q.difficulty}">${q.difficulty === 'E' ? 'Entry' : q.difficulty === 'M' ? 'Mid' : 'Hard'}</span>
            </div>
            <div class="question-stem">${q.stem}</div>
            <ul class="options">
                ${q.options.map(opt => `
                    <li class="option-item" data-question="${q.id}" data-letter="${opt.letter}" onclick="selectOption('${csId}', '${q.id}', '${opt.letter}', ${isSubmitted})">
                        <span class="option-letter">${opt.letter}</span>
                        <span class="option-text">${opt.text}</span>
                    </li>
                `).join('')}
            </ul>
            <div class="explanation-block" id="explain-${q.id}">
                <h4>Correct Answer: ${q.correctAnswer}</h4>
                <p>${q.explanation}</p>
                <div class="why-not">
                    ${Object.entries(q.whyNot).map(([letter, text]) => `
                        <div class="why-not-item"><span class="why-letter">Why not ${letter}?</span> ${text}</div>
                    `).join('')}
                </div>
                <div class="cross-ref">Cross-reference: ${q.crossRef}</div>
            </div>
        </div>
    `;
}

// === Tab Switching ===
function setupTabs(csId) {
    const tabs = document.querySelectorAll(`#tabs-${csId} .section-tab`);
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            // Hide all sections for this CS
            const sections = document.querySelectorAll(`[id^="${csId}-"]`);
            sections.forEach(s => {
                if (s.classList.contains('section-content')) s.classList.remove('active');
            });

            // Show selected section
            const sectionId = `${csId}-${tab.dataset.section}`;
            const section = document.getElementById(sectionId);
            if (section) section.classList.add('active');
        });
    });
}

// === Quiz Interaction ===
function selectOption(csId, qId, letter, isSubmitted) {
    if (isSubmitted) return;

    // Clear previous selection for this question
    document.querySelectorAll(`[data-question="${qId}"]`).forEach(opt => {
        opt.classList.remove('selected');
    });

    // Select this option
    const selected = document.querySelector(`[data-question="${qId}"][data-letter="${letter}"]`);
    if (selected) selected.classList.add('selected');

    // Store answer
    if (!userAnswers[csId]) userAnswers[csId] = {};
    userAnswers[csId][qId] = letter;
    saveState();
}

function submitQuiz(csId) {
    const cs = studyData.caseStudies.find(c => c.id === csId);
    if (!cs) return;

    const answers = userAnswers[csId] || {};
    const answered = Object.keys(answers).length;

    if (answered < cs.questions.length) {
        if (!confirm(`You've answered ${answered} of ${cs.questions.length} questions. Submit anyway?`)) {
            return;
        }
    }

    // Calculate score
    let correct = 0;
    cs.questions.forEach(q => {
        if (answers[q.id] === q.correctAnswer) correct++;
    });

    userScores[csId] = { score: correct, total: cs.questions.length, submitted: true };
    saveState();

    // Show results
    showQuizResults(csId);

    // Update submit buttons
    const actions = document.getElementById(`quiz-actions-${csId}`);
    actions.innerHTML = `
        <button class="btn btn-secondary" onclick="resetQuiz('${csId}')">Retake Quiz</button>
    `;

    // Show score card at top of questions
    const questionsSection = document.getElementById(`${csId}-questions`);
    const scoreHtml = renderScoreCard(correct, cs.questions.length);
    questionsSection.querySelector('.card').insertAdjacentHTML('afterbegin', scoreHtml);

    // Scroll to top of questions section
    questionsSection.scrollIntoView({ behavior: 'smooth' });
}

function showQuizResults(csId) {
    const cs = studyData.caseStudies.find(c => c.id === csId);
    if (!cs) return;

    const answers = userAnswers[csId] || {};

    cs.questions.forEach(q => {
        const userAnswer = answers[q.id];
        const options = document.querySelectorAll(`[data-question="${q.id}"]`);

        options.forEach(opt => {
            opt.classList.remove('selected');
            const letter = opt.dataset.letter;

            if (letter === q.correctAnswer) {
                if (userAnswer === letter) {
                    opt.classList.add('correct');
                } else {
                    opt.classList.add('was-correct');
                }
            } else if (letter === userAnswer && userAnswer !== q.correctAnswer) {
                opt.classList.add('incorrect');
            }
        });

        // Show explanation
        const explain = document.getElementById(`explain-${q.id}`);
        if (explain) explain.classList.add('visible');
    });
}

function renderScoreCard(score, total) {
    const pct = (score / total) * 100;
    let scoreClass, assessment;

    if (score >= 9) {
        scoreClass = 'score-high';
        assessment = 'Exam-ready for this topic area';
    } else if (score >= 7) {
        scoreClass = 'score-mid';
        assessment = 'Strong understanding; review missed concepts';
    } else if (score >= 5) {
        scoreClass = 'score-mid';
        assessment = 'Good foundation; focus on cross-referencing skills and contract knowledge';
    } else {
        scoreClass = 'score-low';
        assessment = 'Review AIA contract documents and ARE PM content areas before reattempting';
    }

    return `
        <div class="score-card" id="score-card-${score}">
            <div class="score-number ${scoreClass}">${score}/${total}</div>
            <div class="score-label">${pct}% Correct</div>
            <div class="score-assessment">${assessment}</div>
        </div>
    `;
}

function resetQuiz(csId) {
    if (!confirm('Reset all answers for this case study? Your previous answers will be cleared.')) return;

    delete userAnswers[csId];
    delete userScores[csId];
    saveState();

    // Re-render
    const cs = studyData.caseStudies.find(c => c.id === csId);
    if (cs) renderCaseStudy(cs);
}

function clearQuiz(csId) {
    delete userAnswers[csId];
    saveState();

    // Clear all selections
    document.querySelectorAll(`#view-${csId} .option-item`).forEach(opt => {
        opt.classList.remove('selected', 'correct', 'incorrect', 'was-correct');
    });
}

// === Results View ===
function updateResultsView() {
    const content = document.getElementById('results-content');
    if (!content || !studyData) return;

    const hasAnyScores = Object.keys(userScores).length > 0;

    if (!hasAnyScores) {
        content.innerHTML = `
            <p style="color: var(--text-muted);">Complete case study quizzes to see your results here.</p>
            <div class="results-grid" style="margin-top: 1.5rem;">
                ${studyData.caseStudies.map(cs => `
                    <div class="card result-card">
                        <div class="result-score score-none">--</div>
                        <div class="result-info">
                            <h4>Case Study ${cs.number}: ${cs.title}</h4>
                            <p>Not attempted yet</p>
                        </div>
                        <div class="result-actions">
                            <button class="btn btn-secondary" onclick="navigateTo('${cs.id}')">Start</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
        return;
    }

    let totalCorrect = 0, totalQuestions = 0;
    const tagStats = {};

    studyData.caseStudies.forEach(cs => {
        const score = userScores[cs.id];
        if (score?.submitted) {
            totalCorrect += score.score;
            totalQuestions += score.total;

            // Calculate per-tag stats
            const answers = userAnswers[cs.id] || {};
            cs.questions.forEach(q => {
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
                                    <div style="height: 100%; width: ${pct}%; background: ${pct >= 80 ? 'var(--success)' : pct >= 60 ? 'var(--warning)' : 'var(--error)'}; border-radius: 4px; transition: width 0.5s;"></div>
                                </div>
                                <span style="width: 80px; text-align: right; font-size: 0.9rem; font-weight: 600;">${stats.correct}/${stats.total} (${pct}%)</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : ''}

        <div class="results-grid">
            ${studyData.caseStudies.map(cs => {
                const score = userScores[cs.id];
                const scoreClass = score?.submitted ? (score.score >= 9 ? 'score-high' : score.score >= 7 ? 'score-mid' : 'score-low') : 'score-none';
                return `
                    <div class="card result-card">
                        <div class="result-score ${scoreClass}">${score?.submitted ? score.score + '/' + score.total : '--'}</div>
                        <div class="result-info">
                            <h4>Case Study ${cs.number}: ${cs.title}</h4>
                            <p>${score?.submitted ? `${Math.round((score.score / score.total) * 100)}% correct` : 'Not attempted yet'}</p>
                        </div>
                        <div class="result-actions">
                            <button class="btn btn-secondary" onclick="navigateTo('${cs.id}')">${score?.submitted ? 'Review' : 'Start'}</button>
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

function resetAllScores() {
    if (!confirm('Reset all scores and answers? This cannot be undone.')) return;
    userAnswers = {};
    userScores = {};
    saveState();
    renderAllCaseStudies();
    updateResultsView();
}
