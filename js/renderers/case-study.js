// === Case Study Renderer ===
// Interface: render(sectionData, container, state)

const CaseStudyRenderer = {

    render(data, container, state) {
        const cs = data;
        const isSubmitted = state.scores[cs.id]?.submitted;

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
                ${cs.documents.map((doc, i) => `<button class="section-tab" data-section="doc${i}">Doc ${String.fromCharCode(65 + i)}</button>`).join('')}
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
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
                        <h3>Questions</h3>
                        <p style="color: var(--text-muted); font-size: 0.88rem;">Answer all ${cs.questions.length} questions, then submit to check your answers.</p>
                    </div>
                    ${cs.questions.map(q => this.renderQuestion(cs.id, q, isSubmitted)).join('')}
                    <div class="btn-group" id="quiz-actions-${cs.id}">
                        ${isSubmitted ? `
                            <button class="btn btn-secondary" onclick="resetQuiz('${cs.id}')">Retake Quiz</button>
                        ` : `
                            <button class="btn btn-primary" onclick="submitQuiz('${cs.id}')">Submit Answers</button>
                            <button class="btn btn-secondary" onclick="clearQuiz('${cs.id}')">Clear All</button>
                        `}
                    </div>
                </div>
            </div>
        `;

        this.setupTabs(cs.id);

        // Restore selections
        if (state.answers[cs.id]) {
            Object.entries(state.answers[cs.id]).forEach(([qId, letter]) => {
                const option = container.querySelector(`[data-question="${qId}"][data-letter="${letter}"]`);
                if (option) option.classList.add('selected');
            });
        }

        // Show results if submitted
        if (isSubmitted) {
            this.showResults(cs, state.answers[cs.id] || {});
        }
    },

    renderQuestion(csId, q, isSubmitted) {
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
    },

    setupTabs(csId) {
        const tabs = document.querySelectorAll(`#tabs-${csId} .section-tab`);
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const sections = document.querySelectorAll(`[id^="${csId}-"]`);
                sections.forEach(s => {
                    if (s.classList.contains('section-content')) s.classList.remove('active');
                });
                const sectionId = `${csId}-${tab.dataset.section}`;
                const section = document.getElementById(sectionId);
                if (section) section.classList.add('active');
            });
        });
    },

    showResults(cs, answers) {
        cs.questions.forEach(q => {
            const userAnswer = answers[q.id];
            const options = document.querySelectorAll(`[data-question="${q.id}"]`);
            options.forEach(opt => {
                opt.classList.remove('selected');
                const letter = opt.dataset.letter;
                if (letter === q.correctAnswer) {
                    opt.classList.add(userAnswer === letter ? 'correct' : 'was-correct');
                } else if (letter === userAnswer && userAnswer !== q.correctAnswer) {
                    opt.classList.add('incorrect');
                }
            });
            const explain = document.getElementById(`explain-${q.id}`);
            if (explain) explain.classList.add('visible');
        });
    }
};
