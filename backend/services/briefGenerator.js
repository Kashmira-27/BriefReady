function values(findings, field) {
  return findings
    .filter((item) => item.label === 'CONFIRMED' && item.verified && item.field === field)
    .map((item) => item.text);
}

function first(values) {
  return values.length ? values.join('; ') : 'To be confirmed';
}

function generateBrief(accepted, type) {
  const confirmed = accepted.filter((item) => item.label === 'CONFIRMED' && item.verified);

  // Deadline: read from subType, check for conflicting dates
  const deadlineItems = confirmed.filter((item) => item.subType === 'deadline');
  let deadline = 'To be confirmed';
  if (deadlineItems.length > 1) {
    const uniqueDates = new Set(deadlineItems.map((d) => d.text));
    if (uniqueDates.size > 1) {
      deadline = 'Conflicting dates: confirm which one';
    } else {
      deadline = deadlineItems[0].text;
    }
  } else if (deadlineItems.length === 1) {
    deadline = deadlineItems[0].text;
  }

  const deliverables = values(confirmed, 'deliverable');
  const purpose = deliverables.length ? `Create ${deliverables[0]}` : 'To be confirmed';

  return {
    projectName: first(values(confirmed, 'company_name')),
    projectPurpose: purpose,
    deliverables: deliverables.length ? deliverables : 'To be confirmed',
    features: values(confirmed, 'features').length ? values(confirmed, 'features') : 'To be confirmed',
    targetAudience: 'To be confirmed',
    designRequirements: first(values(confirmed, 'design')),
    contentResponsibility: first(values(confirmed, 'content')),
    deadline,
    budget: values(confirmed, 'budget').length ? values(confirmed, 'budget')[0] : 'To be confirmed',
    numberOfPages: values(confirmed, 'pages').length ? values(confirmed, 'pages')[0] : 'To be confirmed',
    revisionRounds: values(confirmed, 'revisions').length ? values(confirmed, 'revisions')[0] : 'To be confirmed',
    definitionOfDone: first(values(confirmed, 'definition_of_done')),
  };
}

module.exports = { generateBrief };
