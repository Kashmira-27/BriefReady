const QUESTIONS = {
  budget: ['What is your expected budget?'],
  deadline: ['What is the exact delivery date?'],
  number_of_pages: ['How many pages do you require?'],
  payment_method: ['Which payment methods should the project support?'],
  content_responsibility: ['Who will provide the website content and copy?'],
  revision_rounds: ['How many revision rounds should be included?'],
  target_audience: ['Who is the target audience?'],
  design_style: ['Which design style, colors, or reference sites do you prefer?'],
  definition_of_done: ['What outcomes or acceptance criteria will define the project as complete?']
};
const PRIORITY = { budget: 1, deadline: 1, payment_method: 2, number_of_pages: 2, target_audience: 2, design_style: 2, content_responsibility: 3, revision_rounds: 3, definition_of_done: 3 };

function generateQuestions(findings) {
  const questions = [];
  const seen = new Set();
  for (const finding of findings) {
    let candidates = [];
    let field = finding.field;
    if (finding.label === 'MISSING') candidates = QUESTIONS[field] || [];
    if (finding.label === 'UNCLEAR' && finding.category === 'vague') candidates = ['Which design style do you prefer?'];
    if (finding.label === 'UNCLEAR' && finding.category === 'vague_deadline') { field = 'deadline'; candidates = QUESTIONS.deadline; }
    for (const question of candidates) if (!seen.has(question)) {
      seen.add(question); questions.push({ question, field, priority: PRIORITY[field] || 2 });
    }
  }
  return questions.sort((a, b) => a.priority - b.priority || a.question.localeCompare(b.question));
}

module.exports = { generateQuestions };
