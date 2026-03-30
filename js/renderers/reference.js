// === Reference Renderer ===
// Interface: render(sectionData, container, state)

const ReferenceRenderer = {

    render(data, container, state) {
        const meta = data.content || data;

        // Handle the overview/meta format from the ARE PM guide
        if (meta.title || meta.contentAreas) {
            container.innerHTML = this.renderOverview(meta);
            return;
        }

        // Generic reference content (HTML string)
        if (typeof data.content === 'string') {
            container.innerHTML = `
                <div class="card doc-content">
                    ${data.title ? `<h2>${data.title}</h2>` : ''}
                    ${data.content}
                </div>
            `;
            return;
        }

        container.innerHTML = `<div class="card"><p>Reference content loaded.</p></div>`;
    },

    renderOverview(meta) {
        const areas = meta.contentAreas || {};
        const scoring = meta.scoringGuide || {};

        return `
            <div class="card welcome-card">
                <h2>${meta.title || 'Study Guide Overview'}</h2>
                <p><strong>Division:</strong> ${meta.division || ''}</p>
                <p><strong>Version:</strong> ${meta.version || ''} | <strong>Last Updated:</strong> ${meta.lastUpdated || ''}</p>

                ${Object.keys(areas).length > 0 ? `
                    <div class="content-areas">
                        <h3>Content Areas</h3>
                        <div class="area-grid">
                            ${Object.entries(areas).map(([tag, desc]) => `
                                <div class="area-item">
                                    <span class="tag tag-${tag}">${tag}</span>
                                    ${desc}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                ${Object.keys(scoring).length > 0 ? `
                    <div style="margin-top: 1.5rem; border-top: 1px solid var(--border); padding-top: 1.25rem;">
                        <h3>Scoring Guide</h3>
                        <table>
                            <tr><th>Score</th><th>Assessment</th></tr>
                            ${Object.entries(scoring).map(([range, assessment]) => `
                                <tr><td><strong>${range}</strong></td><td>${assessment}</td></tr>
                            `).join('')}
                        </table>
                    </div>
                ` : ''}

                <div style="margin-top: 1.5rem; border-top: 1px solid var(--border); padding-top: 1.25rem;">
                    <h3>How to Study</h3>
                    <ol>
                        <li><strong>Read the scenario</strong> carefully &mdash; take notes on key dates, dollar amounts, and relationships</li>
                        <li><strong>Study each supporting document</strong> &mdash; highlight terms, conditions, and deadlines</li>
                        <li><strong>Attempt all 10 questions</strong> without looking at answers</li>
                        <li><strong>Submit &amp; review</strong> &mdash; focus on the reasoning, not just the correct letter</li>
                        <li><strong>Re-read any AIA contract sections</strong> you found unfamiliar</li>
                    </ol>
                    <p class="time-target" style="margin-top: 0.75rem;">Time per case study: ~60-90 minutes</p>
                </div>
            </div>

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
    }
};
