function values(findings, field) {
  return findings
    .filter((item) => item.label === 'CONFIRMED' && item.verified && item.field === field)
    .map((item) => item.text);
}

function first(values) {
  return values.length ? values.join('; ') : 'To be confirmed';
}

function resolveSingleOrConflict(items) {
  if (!items.length) return 'To be confirmed';
  const unique = new Set(items.map((v) => v.toLowerCase()));
  return unique.size > 1 ? 'Conflicting values: confirm which one' : items[0];
}

function generateBrief(accepted, type) {
  const confirmed = accepted.filter((item) => item.label === 'CONFIRMED' && item.verified);

  // Deadline: read from subType, check for conflicting dates
  const deadlineItems = confirmed.filter((item) => item.subType === 'deadline');
  let deadline = 'To be confirmed';
  if (deadlineItems.length > 1) {
    const uniqueDates = new Set(deadlineItems.map((d) => d.text.toLowerCase()));
    if (uniqueDates.size > 1) {
      deadline = 'Conflicting dates: confirm which one';
    } else {
      deadline = deadlineItems[0].text;
    }
  } else if (deadlineItems.length === 1) {
    deadline = deadlineItems[0].text;
  }

  const deliverables = values(confirmed, 'deliverable');
  const offerings = values(confirmed, 'offering');
  const problems = values(confirmed, 'problems');
  const excluded = accepted
    .filter((item) => item.label === 'EXCLUDED' && item.verified)
    .map((item) => item.text);
  let purpose = 'To be confirmed';
  if (deliverables.length) {
    purpose = `Create ${deliverables.join(' and ')}`;
  } else if (problems.length) {
    purpose = `Address: ${problems[0]}`;
  } else if (offerings.length) {
    purpose = offerings[0];
  }

  return {
    projectName: first(values(confirmed, 'company_name')),
    projectPurpose: purpose,
    deliverables: deliverables.length ? deliverables : 'To be confirmed',
    features: values(confirmed, 'features').length ? values(confirmed, 'features') : 'To be confirmed',
    outOfScope: excluded.length ? [...new Set(excluded)] : 'None stated',
    targetAudience: first(values(confirmed, 'target_audience')),
    designRequirements: first(values(confirmed, 'design')),
    contentResponsibility: first(values(confirmed, 'content')),
    deadline,
    budget: resolveSingleOrConflict(values(confirmed, 'budget')),
    numberOfPages: resolveSingleOrConflict(values(confirmed, 'pages')),
    revisionRounds: values(confirmed, 'revisions').length ? values(confirmed, 'revisions')[0] : 'To be confirmed',
    definitionOfDone: first(values(confirmed, 'definition_of_done')),
  };
}

module.exports = { generateBrief };
