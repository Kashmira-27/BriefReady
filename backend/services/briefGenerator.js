function values(findings, category) {
  return findings.filter((item) => item.label === 'CONFIRMED' && item.verified && item.category === category).map((item) => item.text);
}

function first(values) { return values.length ? values.join('; ') : 'To be confirmed'; }

function generateBrief(findings) {
  const confirmed = findings.filter((item) => item.label === 'CONFIRMED' && item.verified);
  const deliverables = values(confirmed, 'deliverable');
  const features = values(confirmed, 'feature');
  const responsibilities = values(confirmed, 'responsibility_content');
  const constraints = values(confirmed, 'constraint');
  const purpose = deliverables[0] ? `Create ${deliverables[0]}` : 'To be confirmed';
  return {
    projectName: 'To be confirmed', projectPurpose: purpose,
    deliverables: deliverables.length ? deliverables : 'To be confirmed',
    features: features.length ? features : 'To be confirmed', targetAudience: 'To be confirmed',
    designRequirements: 'To be confirmed', contentResponsibility: first(responsibilities),
    deadline: constraints.find((item) => /\b(?:before|by|on|deadline|deliver)\b/iu.test(item)) || 'To be confirmed',
    budget: constraints.find((item) => /\b(?:budget|price|cost)|[$₹€£]|\b(?:INR|USD|EUR|GBP)\s?\d/iu.test(item)) || 'To be confirmed',
    numberOfPages: constraints.find((item) => /\bpages?\b/iu.test(item)) || 'To be confirmed',
    revisionRounds: values(confirmed, 'revision')[0] || 'To be confirmed',
    definitionOfDone: 'To be confirmed'
  };
}

module.exports = { generateBrief };
