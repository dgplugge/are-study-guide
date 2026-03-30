// === Question Set Renderer ===
// Interface: render(sectionData, container, state)
// Renders standalone question sets without scenario/documents

const QuestionSetRenderer = {

    render(data, container, state) {
        const setId = data.id || data.sectionId || 'qs-default';
        const questions = data.questions || [];
        const isSubmitted = state.scores[setId]?.submitted;

        container.innerHTML = `
            <div class="card">
                <h2>${data.title || 'Practice Questions'}</h2>
                ${data.description ? `<p style="color: var(--text-muted); margin-bottom: 1rem;">${data.description}</p>` : ''}
            </div>

            <div class="card" style="background: transparent; border: none; padding: 0;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
                    <h3>${questions.length} Questions</h3>
                    <p style="color: var(--text-muted); font-size: 0.88rem;">Answer all questions, then submit to check your answers.</p>
                </div>
                ${questions.map(q => this.renderQuestion(setId, q, isSubmitted)).join('')}
                <div class="btn-group" id="quiz-actions-${setId}">
                    ${isSubmitted ? `
                        <button class="btn btn-secondary" onclick="resetQuiz('${setId}')">Retake Quiz</button>
                    ` : `
                        <button class="btn btn-primary" onclick="submitQuiz('${setId}')">Submit Answers</button>
                        <button class="btn btn-secondary" onclick="clearQuiz('${setId}')">Clear All</button>
                    `}
                </div>
            </div>
        `;

        // Restore selections
        if (state.answers[setId]) {
            Object.entries(state.answers[setId]).forEach(([qId, letter]) => {
                const option = container.querySelector(`[data-question="${qId}"][data-letter="${letter}"]`);
                if (option) option.classList.add('selected');
            });
        }

        if (isSubmitted) {
            this.showResults(questions, state.answers[setId] || {});
        }
    },

    renderQuestion(setId, q, isSubmitted) {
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
                        <li class="option-item" data-question="${q.id}" data-letter="${opt.letter}" onclick="selectOption('${setId}', '${q.id}', '${opt.letter}', ${isSubmitted})">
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

    showResults(questions, answers) {
        questions.forEach(q => {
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
