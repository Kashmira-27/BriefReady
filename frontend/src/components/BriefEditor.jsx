import React, { useCallback } from 'react';
import CopyButton from './CopyButton';
import { clientBadgeInfo } from '../lib/clientFlow.js';

export default function BriefEditor({ brief, checklist, analysis, onChange, onEdited }) {
  const [edits, setEdits] = React.useState({});

  React.useEffect(() => {
    setEdits({});
  }, [checklist ? JSON.stringify(checklist) : JSON.stringify(brief)]);

  const handleChange = useCallback((key, value) => {
    setEdits((prev) => ({ ...prev, [key]: value }));
    if (typeof onEdited === 'function') onEdited();
  }, [onEdited]);

  const handleBlur = useCallback(
    (key, currentValue) => {
      const str = Array.isArray(currentValue)
        ? currentValue.join(', ')
        : String(currentValue == null ? '' : currentValue);
      if (!str.trim()) {
        setEdits((prev) => ({ ...prev, [key]: 'To be confirmed' }));
        onChange(key, 'To be confirmed');
      } else {
        onChange(key, str);
      }
      if (typeof onEdited === 'function') onEdited();
    },
    [onChange, onEdited]
  );

  const useChecklist = Array.isArray(checklist) && checklist.length > 0;
  if (!useChecklist && !brief) return null;

  const items = useChecklist
    ? [
        ...checklist.map((item) => ({ key: item.key, label: item.label, value: item.value })),
        ...(brief && brief.outOfScope !== undefined
          ? [{ key: 'outOfScope', label: FIELD_LABELS.outOfScope, value: brief.outOfScope }]
          : []),
      ]
    : Object.keys(brief).map((key) => ({
        key,
        label: FIELD_LABELS[key] || key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
        value: brief[key],
      }));

  const rawValueFor = (key) => {
    if (edits[key] !== undefined) return edits[key];
    const item = items.find((entry) => entry.key === key);
    return item ? item.value : '';
  };

  const displayValueFor = (key) => {
    const text = rawValueFor(key);
    const str = Array.isArray(text) ? text.join(', ') : String(text == null ? '' : text);
    if (edits[key] !== undefined) return str;
    return str.trim() ? str : 'To be confirmed';
  };

  const copyValueFor = (key) => {
    const str = displayValueFor(key);
    return str.trim() ? str : 'To be confirmed';
  };

  const briefText = items
    .map((item) => `${item.label}: ${copyValueFor(item.key)}`)
    .join('\n');

  return (
    <section className="panel">
      <div className="copy-header">
        <h2>Editable brief</h2>
        <CopyButton text={briefText} label="Copy brief" />
      </div>
      <p className="note">This draft is a starting point. Unresolved fields read "To be confirmed" — do not present an assumption as a fact.</p>
      {items.map((item) => {
        const badge = clientBadgeInfo(analysis, item.key);
        return (
        <div className="brief-field" key={item.key}>
          <div className="brief-field-header">
            <label className="field-label" htmlFor={`brief-${item.key}`}>{item.label}</label>
            {badge.client && (
              <span className="client-answer-badge">
                {badge.stillUnclear ? 'Client answer, still unclear' : 'Client answer'}
              </span>
            )}
          </div>
          <textarea
            id={`brief-${item.key}`}
            value={displayValueFor(item.key)}
            onChange={(e) => handleChange(item.key, e.target.value)}
            onBlur={(e) => handleBlur(item.key, e.target.value)}
            rows={2}
          />
        </div>
        );
      })}
    </section>
  );
}

const FIELD_LABELS = {
  projectName: 'Project name',
  projectPurpose: 'Project purpose',
  deliverables: 'Deliverables',
  features: 'Features',
  outOfScope: 'Out of scope',
  targetAudience: 'Target audience',
  designRequirements: 'Design requirements',
  contentResponsibility: 'Content responsibility',
  deadline: 'Deadline',
  budget: 'Budget',
  numberOfPages: 'Number of pages',
  revisionRounds: 'Revision rounds',
  definitionOfDone: 'Definition of done',
};
