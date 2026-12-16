import { ALLOWED_FIELDS } from './replyLink.js';

const ALLOWED_FIELDS_SET = new Set(ALLOWED_FIELDS);

function checklistItems(checklist) {
  return Array.isArray(checklist) ? checklist : [];
}

function checklistKeys(checklist) {
  const keys = [];
  for (const item of checklistItems(checklist)) {
    if (item && typeof item.key === 'string' && item.key !== '') keys.push(item.key);
  }
  return keys;
}

function isAiQuestion(item) {
  return Boolean(item && (item.source === 'ai' || item.aiGenerated === true));
}

function finiteNumberOrZero(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function detectRequestType(checklist) {
  const keys = new Set(checklistKeys(checklist));
  if (keys.has('company_name') && keys.has('usage')) return 'logo';
  if (keys.has('pages') || keys.has('domain_hosting')) return 'website';
  return 'generic';
}

export function buildLinkFields(checklist, questions) {
  const eligible = [];
  const eligibleSet = new Set();
  for (const item of checklistItems(checklist)) {
    if (!item || typeof item.key !== 'string') continue;
    if (!ALLOWED_FIELDS_SET.has(item.key)) continue;
    if (String(item.status || '').toUpperCase() === 'CONFIRMED') continue;
    if (eligibleSet.has(item.key)) continue;
    eligibleSet.add(item.key);
    eligible.push(item.key);
  }

  const ordered = [];
  const seen = new Set();
  const push = (field) => {
    if (typeof field !== 'string') return;
    if (!eligibleSet.has(field)) return;
    if (seen.has(field)) return;
    seen.add(field);
    ordered.push(field);
  };

  if (Array.isArray(questions)) {
    for (const question of questions) {
      if (!question || isAiQuestion(question)) continue;
      push(question.field);
    }
  }
  for (const key of eligible) push(key);

  return ordered.slice(0, 8);
}

export function combineAnswers(previousAnswers, newAnswers) {
  const byField = new Map();
  const lists = [
    Array.isArray(previousAnswers) ? previousAnswers : [],
    Array.isArray(newAnswers) ? newAnswers : [],
  ];
  for (const list of lists) {
    for (const answer of list) {
      if (!answer || typeof answer !== 'object' || typeof answer.field !== 'string' || answer.field === '') continue;
      byField.set(answer.field, answer);
    }
  }
  return Array.from(byField.values());
}

export function answersMatchChecklist(answers, checklist) {
  if (!Array.isArray(answers)) return { ok: false, badFields: [] };
  const keys = new Set(checklistKeys(checklist));
  const badFields = [];
  for (const answer of answers) {
    const field = answer && typeof answer.field === 'string' ? answer.field : null;
    if (!field || !keys.has(field)) {
      if (field && !badFields.includes(field)) badFields.push(field);
    }
  }
  return badFields.length === 0 ? { ok: true } : { ok: false, badFields };
}

export function readinessChange(baseline, current) {
  return {
    from: finiteNumberOrZero(baseline?.percentage),
    to: finiteNumberOrZero(current?.percentage),
    completeFrom: finiteNumberOrZero(baseline?.completeFields),
    completeTo: finiteNumberOrZero(current?.completeFields),
    total: finiteNumberOrZero(current?.totalFields) || finiteNumberOrZero(baseline?.totalFields),
  };
}

export function keepPreviousAi(mergedResponse, previousResponse) {
  if (!mergedResponse || typeof mergedResponse !== 'object') return mergedResponse;
  const copy = { ...mergedResponse };

  const previousAi = previousResponse && typeof previousResponse === 'object' ? previousResponse.ai : undefined;
  const previousQuestions =
    previousResponse && Array.isArray(previousResponse.questions) ? previousResponse.questions : [];
  const aiQuestions = previousQuestions.filter(isAiQuestion);

  if (!previousAi || typeof previousAi !== 'object' || aiQuestions.length === 0) {
    return copy;
  }

  const mergedQuestions = Array.isArray(mergedResponse.questions) ? mergedResponse.questions : [];
  const ruleQuestions = mergedQuestions.filter((item) => !isAiQuestion(item));
  copy.ai = previousAi;
  copy.questions = [...ruleQuestions, ...aiQuestions];
  return copy;
}

export function clientBadgeInfo(analysis, key) {
  if (!analysis || typeof analysis !== 'object' || typeof key !== 'string') {
    return { client: false };
  }
  const confirmed = Array.isArray(analysis.confirmed) ? analysis.confirmed : [];
  const confirmedFinding = confirmed.find(
    (item) => item && item.field === key && item.source === 'client'
  );
  if (confirmedFinding) return { client: true, stillUnclear: false };

  const unclear = Array.isArray(analysis.unclear) ? analysis.unclear : [];
  const unclearFinding = unclear.find(
    (item) => item && item.field === key && item.source === 'client'
  );
  if (unclearFinding) return { client: true, stillUnclear: true };

  return { client: false };
}

const DEFAULT_FIELD_LABELS = {
  deliverable: 'Deliverable',
  pages: 'Number of pages',
  features: 'Features',
  content: 'Content',
  design: 'Design requirements',
  deadline: 'Deadline',
  budget: 'Budget',
  revisions: 'Revision rounds',
  definition_of_done: 'Definition of done',
  domain_hosting: 'Domain and hosting',
  company_name: 'Company name',
  usage: 'Usage',
  file_formats: 'File formats',
  concepts: 'Concepts',
  offering: 'Business / offering',
  problems: 'Problems / pain points',
  target_audience: 'Target audience',
};

export function fieldLabel(checklist, field) {
  if (typeof field !== 'string' || field === '') return '';
  const items = checklistItems(checklist);
  const found = items.find((item) => item && item.key === field);
  if (found && found.label) return String(found.label);
  if (DEFAULT_FIELD_LABELS[field]) return DEFAULT_FIELD_LABELS[field];
  const spaced = field.replace(/_/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : '';
}

export function buildAppliedBanner({ confirmedCount, totalCount, fromPct, toPct, unclearCount = 0 }) {
  const confirmed = finiteNumberOrZero(confirmedCount);
  const total = finiteNumberOrZero(totalCount);
  const from = finiteNumberOrZero(fromPct);
  const to = finiteNumberOrZero(toPct);
  const unclear = finiteNumberOrZero(unclearCount);
  const fieldWord = total === 1 ? 'field' : 'fields';
  return (
    `Client answers applied: ${confirmed} of ${total} ${fieldWord} confirmed. ` +
    `Readiness went from ${from}% to ${to}%.` +
    (unclear > 0 ? ` ${unclear} still unclear.` : '')
  );
}

export function detectCurrency(text) {
  const value = typeof text === 'string' ? text : '';
  if (/€|\bEUR\b/i.test(value)) return 'EUR';
  if (/£|\bGBP\b/i.test(value)) return 'GBP';
  if (/\$|\bUSD\b/i.test(value)) return 'USD';
  if (/₹|\bINR\b|\bRs\.?\b|\brupees?\b|रुपये|रुपया/i.test(value)) return 'INR';
  return null;
}

export function applyBriefEditsToChecklist(checklist, briefEdits) {
  const items = checklistItems(checklist);
  if (!briefEdits || typeof briefEdits !== 'object' || Object.keys(briefEdits).length === 0) {
    return items;
  }
  return items.map((item) => {
    if (!item || typeof item.key !== 'string' || briefEdits[item.key] === undefined) {
      return item;
    }
    const edited = String(briefEdits[item.key] == null ? '' : briefEdits[item.key]).trim();
    if (!edited || edited.toLowerCase() === 'to be confirmed') {
      const prevStatus = String(item.status || '').toUpperCase();
      return {
        ...item,
        status: prevStatus === 'UNCLEAR' ? 'UNCLEAR' : 'MISSING',
        value: 'To be confirmed',
      };
    }
    if (/^conflicting\s+(?:dates|values)/i.test(edited)) {
      return { ...item, status: 'UNCLEAR', value: 'To be confirmed' };
    }
    return { ...item, status: 'CONFIRMED', value: edited };
  });
}

export function computeReadinessFromChecklist(checklist) {
  const items = checklistItems(checklist);
  const totalFields = items.length;
  const completeFields = items.filter((item) => String(item?.status || '').toUpperCase() === 'CONFIRMED').length;
  const unclearFields = items.filter((item) => String(item?.status || '').toUpperCase() === 'UNCLEAR').length;
  const missingFields = totalFields - completeFields - unclearFields;
  const remainingFields = unclearFields + missingFields;
  const percentage = totalFields ? Math.round((completeFields / totalFields) * 100) : 0;
  return {
    completeFields,
    totalFields,
    remainingFields,
    unclearFields,
    missingFields,
    percentage,
  };
}
