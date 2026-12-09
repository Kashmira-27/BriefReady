const QUESTION_WORDING = {
  deadline: 'What is the exact deadline date?',
  budget: 'What is your budget range?',
  pages: 'Which pages do you want?',
  features_order_form: 'What should the order form collect, and how will orders be received and paid?',
  features_general: 'What should the website be able to do (for example a contact form, bookings or online orders)?',
  design_website: 'Can you share two or three websites whose look you like?',
  design_logo: 'Can you share two or three logos you like?',
  design_other: 'Can you share two or three examples you like?',
  usage: 'Where will the logo be used (web, print, both)?',
  company_name: 'What is the company name, and are there colours you prefer?',
  content: 'Who will write the text and provide the images?',
  file_formats: 'Which file formats do you need?',
  concepts: 'How many concepts do you want to see?',
  domain_hosting: 'Do you already have a domain name and hosting?',
  revisions: 'How many rounds of revisions are included?',
  definition_of_done: 'How will we agree that the work is finished?',
};

const PRIORITY_ORDER = {
  website: ['deadline', 'budget', 'pages', 'features', 'design', 'content', 'domain_hosting', 'revisions', 'definition_of_done'],
  logo: ['deadline', 'budget', 'usage', 'company_name', 'design', 'file_formats', 'concepts', 'revisions'],
  generic: ['deadline', 'budget', 'features', 'design', 'content', 'revisions', 'definition_of_done'],
};

function hasOrderFormFinding(accepted) {
  return accepted.some((item) => item.label === 'CONFIRMED' && item.category === 'feature' && item.subType === 'order_form');
}

function generateQuestions(accepted, type, checklist) {
  const statusByField = {};
  for (const c of checklist) {
    statusByField[c.key] = c.status;
  }

  const order = PRIORITY_ORDER[type] || PRIORITY_ORDER.generic;
  const questions = [];

  for (const key of order) {
    const status = statusByField[key];
    if (status === 'CONFIRMED' && !(key === 'features' && hasOrderFormFinding(accepted))) continue;

    let questionText;
    if (key === 'deadline') questionText = QUESTION_WORDING.deadline;
    else if (key === 'budget') questionText = QUESTION_WORDING.budget;
    else if (key === 'pages') questionText = QUESTION_WORDING.pages;
    else if (key === 'features') {
      questionText = hasOrderFormFinding(accepted)
        ? QUESTION_WORDING.features_order_form
        : QUESTION_WORDING.features_general;
    } else if (key === 'design') {
      if (type === 'logo') questionText = QUESTION_WORDING.design_logo;
      else if (type === 'website') questionText = QUESTION_WORDING.design_website;
      else questionText = QUESTION_WORDING.design_other;
    } else if (key === 'usage') questionText = QUESTION_WORDING.usage;
    else if (key === 'company_name') questionText = QUESTION_WORDING.company_name;
    else if (key === 'content') questionText = QUESTION_WORDING.content;
    else if (key === 'file_formats') questionText = QUESTION_WORDING.file_formats;
    else if (key === 'concepts') questionText = QUESTION_WORDING.concepts;
    else if (key === 'domain_hosting') questionText = QUESTION_WORDING.domain_hosting;
    else if (key === 'revisions') questionText = QUESTION_WORDING.revisions;
    else if (key === 'definition_of_done') questionText = QUESTION_WORDING.definition_of_done;
    else continue;

    questions.push({
      question: questionText,
      field: key,
      priority: order.indexOf(key) + 1,
    });
  }

  return questions.slice(0, 5);
}

module.exports = { generateQuestions };
