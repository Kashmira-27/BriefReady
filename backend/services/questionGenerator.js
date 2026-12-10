const PRIORITY_ORDER = {
  website: ['deliverable', 'deadline', 'budget', 'pages', 'features', 'design', 'content', 'domain_hosting', 'revisions', 'definition_of_done'],
  logo: ['deliverable', 'deadline', 'budget', 'usage', 'company_name', 'design', 'file_formats', 'concepts', 'revisions'],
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

function toClientSubject(deliverables, type) {
  if (!deliverables.length) {
    if (type === 'website') return 'the website';
    if (type === 'logo') return 'the logo';
    return 'this project';
  }
  let raw = shortenPhrase(deliverables[0], 6)
    .replace(/\bmy\b/gi, 'your')
    .replace(/\bour\b/gi, 'your');
  if (/^your\b/i.test(raw)) return raw;
  if (/\b(?:your|website|site|logo|app|store|dashboard|portal|platform|software|system|tool|bot|script)\b/i.test(raw)) {
    return `the ${raw}`;
  }
  return raw;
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
      return `Which payment methods, currencies, and gateways should ${subject} support (and are refunds or invoices needed)?`;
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
    return `What should ${subject} be able to do (for example a contact form, bookings, or online orders)?`;
  }
  return `What key features or actions should ${subject} support (for example user login, forms, payments, or notifications)?`;
}

function buildQuestion(key, accepted, type, statusByField, subject, deliverables, features) {
  const unclearDeadline = getUnclearQuotes(accepted, 'deadline');
  const unclearBudget = getUnclearQuotes(accepted, 'budget');
  const unclearDesign = getUnclearQuotes(accepted, 'design');
  const unclearContent = getUnclearQuotes(accepted, 'content');
  const unclearDomain = getUnclearQuotes(accepted, 'domain_hosting');

  switch (key) {
    case 'deliverable':
      if (deliverables.length > 0) {
        return `What would you like built for ${subject} (for example a website, mobile app, product showcase, or branding)?`;
      }
      return 'What would you like built (for example a website, mobile app, logo, or software)?';

    case 'deadline':
      if (unclearDeadline.length > 0) {
        return `You mentioned ${joinQuoted(unclearDeadline, 2)} — what is the exact target delivery date for ${subject}?`;
      }
      return `What is the exact deadline date for ${subject}?`;

    case 'budget':
      if (unclearBudget.length > 0) {
        return `You noted ${joinQuoted(unclearBudget, 1)} — what approximate budget range do you have in mind for ${subject}?`;
      }
      return `What is your budget range for ${subject}?`;

    case 'pages':
      return `Which pages do you want on ${subject} (for example Home, About, Services, Contact)?`;

    case 'features':
      return buildFeatureQuestion(accepted, type, subject, features);

    case 'design':
      if (type === 'logo') {
        if (unclearDesign.length > 0) {
          return `What does ${joinQuoted(unclearDesign)} look like to you, and can you share two or three logos you like?`;
        }
        return `Can you share two or three logos you like for ${subject}?`;
      }
      if (type === 'website') {
        if (unclearDesign.length > 0) {
          return `What does ${joinQuoted(unclearDesign)} mean visually for ${subject}, and can you share two or three websites whose look you like?`;
        }
        return `Can you share two or three websites whose look you like for ${subject}?`;
      }
      if (unclearDesign.length > 0) {
        return `What does ${joinQuoted(unclearDesign)} look like for ${subject}, and can you share two or three examples you like?`;
      }
      return `Can you share two or three visual examples or brand references you like for ${subject}?`;

    case 'usage':
      return `Where will ${subject} be used (web, print, packaging, social media, or all of these)?`;

    case 'company_name':
      return 'What is the company name, and are there colours or fonts you prefer?';

    case 'content':
      if (unclearContent.length > 0) {
        return `You mentioned ${joinQuoted(unclearContent, 1)} — when will those materials be ready and who will prepare them?`;
      }
      if (type === 'website') {
        return `Who will write the text and provide the photos or product details for ${subject}?`;
      }
      return `Who will provide the text, data, or media assets needed for ${subject}?`;

    case 'file_formats':
      return `Which file formats do you need for ${subject} (for example SVG, PNG, PDF)?`;

    case 'concepts':
      return `How many initial concepts do you want to see for ${subject}?`;

    case 'domain_hosting':
      if (unclearDomain.length > 0) {
        return `You mentioned ${joinQuoted(unclearDomain, 1)} — do you need help registering a domain and setting up hosting for ${subject}?`;
      }
      return `Do you already have a domain name and hosting for ${subject}?`;

    case 'revisions':
      return `How many rounds of revisions should be included for ${subject}?`;

    case 'definition_of_done':
      return `How will we agree that ${subject} is complete and ready for handover?`;

    default:
      return null;
  }
}

function generateQuestions(accepted, type, checklist) {
  const statusByField = {};
  for (const c of checklist) {
    statusByField[c.key] = c.status;
  }

  const deliverables = getConfirmedValues(accepted, 'deliverable');
  const features = getConfirmedValues(accepted, 'features');
  const subject = toClientSubject(deliverables, type);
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

    questions.push({
      question: questionText,
      field: key,
      priority: order.indexOf(key) + 1,
    });
  }

  return questions.slice(0, 5);
}

module.exports = { generateQuestions };
