const PRIORITY_ORDER = {
  website: ['deliverable', 'deadline', 'budget', 'pages', 'features', 'design', 'content', 'domain_hosting', 'revisions', 'definition_of_done'],
  logo: ['deliverable', 'deadline', 'budget', 'usage', 'company_name', 'design', 'file_formats', 'concepts', 'revisions'],
  problem: ['deliverable', 'definition_of_done', 'target_audience', 'deadline', 'budget', 'problems', 'company_name'],
  generic: ['deliverable', 'deadline', 'budget', 'features', 'design', 'content', 'revisions', 'definition_of_done'],
};

const CLEAR_DELIVERABLE_MEDIUM_RE = /\b(?:website|web\s*site|web\s*page|webpage|landing\s+page|site|store|shop|logo|app|application|software|system|tool|platform|dashboard|portal|crm|erp|saas|bot|chatbot|script|scraper|api|backend|extension|plugin|brochure|poster|flyer|banner|deck|presentation|design|wireframe|prototype|video|animation|illustration|packaging|tracker|splitter|generator|blog|portfolio|newsletter)\b/i;

function hasOrderFormFinding(accepted) {
  return accepted.some((item) => item.label === 'CONFIRMED' && item.category === 'feature' && item.subType === 'order_form');
}

function getConfirmedValues(accepted, field) {
  return accepted
    .filter((item) => item.label === 'CONFIRMED' && item.field === field)
    .map((item) => item.text);
}

function getUnclearQuotes(accepted, field) {
  return accepted
    .filter((item) => item.label === 'UNCLEAR' && item.field === field && item.quote)
    .map((item) => item.quote);
}

function shortenPhrase(text, maxWords = 6) {
  const cleaned = String(text || '').replace(/^(?:a|an|the)\s+/i, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return cleaned;
  const forIdx = words.findIndex((w) => w.toLowerCase() === 'for');
  if (forIdx >= 2 && forIdx <= maxWords) {
    return words.slice(0, forIdx).join(' ');
  }
  const sliced = words.slice(0, maxWords);
  while (sliced.length > 2 && /^(?:for|with|of|to|in|on|at|and|or)$/i.test(sliced[sliced.length - 1])) {
    sliced.pop();
  }
  return sliced.join(' ');
}

function formatSingleSubject(raw) {
  const formatted = shortenPhrase(raw, 6)
    .replace(/\bmy\b/gi, 'your')
    .replace(/\bour\b/gi, 'your');
  if (/^your\b/i.test(formatted)) return formatted;
  if (/\b(?:your|website|site|logo|app|store|dashboard|portal|platform|software|system|tool|bot|script)\b/i.test(formatted)) {
    return `the ${formatted}`;
  }
  return formatted;
}

function toClientSubject(deliverables, type, accepted = []) {
  if (!deliverables.length) {
    if (type === 'website') return 'the website';
    if (type === 'logo') return 'the logo';
    if (type === 'problem') {
      const companies = getConfirmedValues(accepted, 'company_name');
      if (companies.length) return companies[0];
      const offerings = getConfirmedValues(accepted, 'offering');
      if (offerings.length) return shortenPhrase(offerings[0], 5);
    }
    return 'this project';
  }
  if (deliverables.length === 1) {
    return formatSingleSubject(deliverables[0]);
  }
  const parts = deliverables.slice(0, 2).map((d) => shortenPhrase(d, 5).replace(/\b(?:my|our)\b/gi, 'your'));
  return `the ${parts[0]} and ${parts[1]}`;
}

function toWebsiteSubject(deliverables, fallbackSubject) {
  const webDeliverable = deliverables.find((d) => /\b(?:website|web\s*site|web\s*page|webpage|landing\s*page|site|store|shop)\b/i.test(d));
  return webDeliverable ? formatSingleSubject(webDeliverable) : fallbackSubject;
}

function needsDeliverableClarification(deliverables, type) {
  if (!deliverables.length) return true;
  if (type !== 'generic') return false;
  return !deliverables.some((d) => CLEAR_DELIVERABLE_MEDIUM_RE.test(d));
}

function joinQuoted(items, max = 3) {
  const unique = [...new Set(items.map((s) => s.trim()).filter(Boolean))].slice(0, max);
  if (!unique.length) return '';
  if (unique.length === 1) return `"${unique[0]}"`;
  if (unique.length === 2) return `"${unique[0]}" and "${unique[1]}"`;
  return `"${unique.slice(0, -1).join('", "')}", and "${unique[unique.length - 1]}"`;
}

function buildFeatureQuestion(accepted, type, subject, features) {
  if (hasOrderFormFinding(accepted)) {
    return `What should the order form for ${subject} collect, and how will orders be received and paid?`;
  }

  const joinedFeatures = features.join(' ').toLowerCase();

  if (features.length > 0 && type !== 'logo') {
    if (/\b(?:payment|payments|checkout|upi|stripe|razorpay|paypal|billing|invoic)\b/.test(joinedFeatures)) {
      return 'Which payment methods do you need to accept (for example cards, UPI, PayPal)?';
    }
    if (/\b(?:booking|bookings|appointment|appointments|reservation|reservations|table\s+booking|schedul)\b/.test(joinedFeatures)) {
      return `How should bookings work for ${subject} (available time slots, confirmations, cancellations, or capacity limits)?`;
    }
    if (/\b(?:login|sign\s*-?\s*up|signup|registration|user\s+accounts?|auth|otp|role)\b/.test(joinedFeatures)) {
      return `What login methods (email, phone/OTP, Google) and user roles does ${subject} need?`;
    }
    if (/\b(?:dashboard|analytics|charts?|reports?|tracking)\b/.test(joinedFeatures)) {
      return `Which metrics, data sources, and filters should ${subject} display or track?`;
    }
    const previewItems = features.slice(0, 3);
    const preview =
      previewItems.length === 1
        ? previewItems[0]
        : previewItems.length === 2
          ? `${previewItems[0]} and ${previewItems[1]}`
          : `${previewItems.slice(0, -1).join(', ')}, and ${previewItems[previewItems.length - 1]}`;
    return `How should ${preview} work in the final deliverable, and are there any other key features needed?`;
  }

  if (type === 'website') {
    return `What functions should ${subject} support?`;
  }
  return `What key features or actions should ${subject} support?`;
}

function buildQuestion(key, accepted, type, statusByField, subject, deliverables, features) {
  const unclearDeadline = getUnclearQuotes(accepted, 'deadline');
  const unclearBudget = getUnclearQuotes(accepted, 'budget');
  const unclearDesign = getUnclearQuotes(accepted, 'design');
  const unclearContent = getUnclearQuotes(accepted, 'content');
  const unclearDomain = getUnclearQuotes(accepted, 'domain_hosting');
  const problems = getConfirmedValues(accepted, 'problems');
  const webSubject = toWebsiteSubject(deliverables, subject);

  switch (key) {
    case 'deliverable':
      if (type === 'problem') {
        const problemHint = problems.length ? ` (such as ${problems.slice(0, 2).join(' and ')})` : '';
        return `What type of solution or deliverable does ${subject} need to fix these issues${problemHint} (for example a website redesign, delivery tracking, marketing plan, or operations change)?`;
      }
      if (features.some((feature) => /\bcontact form\b/i.test(feature)) && features.some((feature) => /\bpayments?\b/i.test(feature))) {
        return 'You mentioned a contact form and payments. Is this a website, a mobile app, or something else?';
      }
      if (deliverables.length > 0) {
        return `What would you like built for ${subject} (for example a website, mobile app, product showcase, or branding)?`;
      }
      return 'What would you like built for this project?';

    case 'deadline':
      if (type === 'logo') {
        if (unclearDeadline.length > 0) {
          return `You mentioned ${joinQuoted(unclearDeadline, 1)} — when do you need it by?`;
        }
        return 'When do you need it by?';
      }
      if (unclearDeadline.length > 0) {
        return `You mentioned ${joinQuoted(unclearDeadline, 2)} — what is the exact target delivery date for ${subject}?`;
      }
      return `What is the exact deadline date for ${subject}?`;

    case 'budget':
      if (type === 'logo') {
        if (unclearBudget.length > 0) {
          return `You mentioned ${joinQuoted(unclearBudget, 1)} — what's your budget range?`;
        }
        return "What's your budget range?";
      }
      if (unclearBudget.length > 0) {
        return `You noted ${joinQuoted(unclearBudget, 1)} — what approximate budget range do you have in mind for ${subject}?`;
      }
      return `What is your budget range for ${subject}?`;

    case 'pages':
      return `Which pages do you want on ${webSubject} (for example Home, About, Services, Contact)?`;

    case 'features':
      return buildFeatureQuestion(accepted, type, type === 'website' ? webSubject : subject, features);

    case 'design': {
      const confirmedDesign = getConfirmedValues(accepted, 'design');
      const hasDesignReference = confirmedDesign.some((item) => /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.[a-z]{2,}\b)/i.test(item));
      if (type === 'logo') {
        if (unclearDesign.length > 0) {
          return hasDesignReference
            ? `What does ${joinQuoted(unclearDesign)} mean visually for the logo? Any preferred colors or fonts?`
            : `What does ${joinQuoted(unclearDesign)} mean to you? Can you share two or three logos you like, and what you like about them? Any preferred colors or fonts?`;
        }
        return 'Can you share two or three logos you like, and what you like about them? Any preferred colors or fonts?';
      }
      if (type === 'website') {
        const hasMultiple = deliverables.length > 1;
        const targetLabel = subject === 'the website' ? '' : ` for ${subject}`;
        if (unclearDesign.length > 0) {
          return hasDesignReference
            ? `What does ${joinQuoted(unclearDesign)} mean visually for ${subject}?`
            : `What does ${joinQuoted(unclearDesign)} mean visually for ${subject}, and can you share two or three ${hasMultiple ? 'examples' : 'websites'} whose look you like?`;
        }
        return `Can you share two or three ${hasMultiple ? 'examples' : 'websites'} whose look you like${targetLabel}?`;
      }
      if (unclearDesign.length > 0) {
        return hasDesignReference
          ? `What does ${joinQuoted(unclearDesign)} look like for ${subject}?`
          : `What does ${joinQuoted(unclearDesign)} look like for ${subject}, and can you share two or three examples you like?`;
      }
      return `Can you share two or three visual examples or brand references you like for ${subject}?`;
    }

    case 'usage':
      return `Where will ${subject} be used (web, print, packaging, social media, or all of these)?`;

    case 'company_name':
      return 'What exact name or text should appear on the logo?';

    case 'content':
      if (unclearContent.length > 0) {
        return `You mentioned ${joinQuoted(unclearContent, 1)} — when will those materials be ready and who will prepare them?`;
      }
      if (type === 'website') {
        return `Who will write the text and provide the photos or product details for ${webSubject}?`;
      }
      return `Who will provide the text, data, or media assets needed for ${subject}?`;

    case 'file_formats':
      return type === 'logo'
        ? 'Which file formats do you need for the logo (for example SVG, PNG, PDF)?'
        : `Which file formats do you need for ${subject} (for example SVG, PNG, PDF)?`;

    case 'concepts':
      return type === 'logo'
        ? 'How many initial logo concepts would you like?'
        : `How many initial concepts do you want to see for ${subject}?`;

    case 'domain_hosting':
      if (unclearDomain.length > 0) {
        return `You mentioned ${joinQuoted(unclearDomain, 1)} — do you need help registering a domain and setting up hosting for ${webSubject}?`;
      }
      return `Do you already have a domain name and hosting for ${webSubject}?`;

    case 'revisions':
      return type === 'logo'
        ? 'How many revision rounds should be included?'
        : `How many rounds of revisions should be included for ${subject}?`;

    case 'definition_of_done':
      if (type === 'problem') {
        const goalHint = problems.length ? ` (for example reversing "${shortenPhrase(problems[0], 6)}")` : '';
        return `What measurable target defines success for ${subject}${goalHint}?`;
      }
      return `How will we agree that ${subject} is complete and ready for handover?`;

    case 'target_audience':
      return `Who is ${subject}'s target customer segment and primary location?`;

    case 'problems':
      return `Which of the stated issues for ${subject} is the highest priority to fix first?`;

    default:
      return null;
  }
}

function generateQuestions(accepted, type, checklist) {
  // Never ask about or mention anything the client explicitly ruled out.
  accepted = accepted.filter((item) => item.label !== 'EXCLUDED');
  const statusByField = {};
  for (const c of checklist) {
    statusByField[c.key] = c.status;
  }

  const deliverables = getConfirmedValues(accepted, 'deliverable');
  const features = getConfirmedValues(accepted, 'features');
  const subject = toClientSubject(deliverables, type, accepted);
  const clarifyDeliverable = needsDeliverableClarification(deliverables, type);
  const clarifyGenericFeatures = type === 'generic' && features.length > 0;

  const order = PRIORITY_ORDER[type] || PRIORITY_ORDER.generic;
  const questions = [];

  for (const key of order) {
    const status = statusByField[key];
    const shouldAskConfirmed =
      (key === 'deliverable' && clarifyDeliverable) ||
      (key === 'features' && (hasOrderFormFinding(accepted) || clarifyGenericFeatures));

    if (status === 'CONFIRMED' && !shouldAskConfirmed) continue;

    const questionText = buildQuestion(key, accepted, type, statusByField, subject, deliverables, features);
    if (!questionText) continue;
    const cleanedQuestion = questionText.replace(/\b(logo|website|site|app)\s+(?:for|on)\s+the\s+\1\b/gi, '$1');

    questions.push({
      question: cleanedQuestion,
      field: key,
      priority: order.indexOf(key) + 1,
    });
  }

  // Keep the primary clarification list concise, while ensuring website briefs
  // still ask about content, revisions, and completion criteria when missing.
  if (type === 'logo') return questions;
  if (type === 'website') {
    const selected = questions.slice(0, 5);
    for (const key of ['content', 'revisions', 'definition_of_done']) {
      if (statusByField[key] === 'CONFIRMED' || selected.some((item) => item.field === key)) continue;
      const supplement = questions.find((item) => item.field === key);
      if (supplement) selected.push(supplement);
    }
    return selected;
  }
  return questions.slice(0, 5);
}

module.exports = { generateQuestions };
