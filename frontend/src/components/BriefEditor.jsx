import React, { useCallback } from 'react';
import CopyButton from './CopyButton';

export default function BriefEditor({ brief, checklist, onChange }) {
  const [edits, setEdits] = React.useState({});

  React.useEffect(() => {
    setEdits({});
  }, [checklist ? JSON.stringify(checklist) : JSON.stringify(brief)]);

  const useChecklist = Array.isArray(checklist) && checklist.length > 0;

  const rawValueFor = (key) => {
    if (edits[key] !== undefined) return edits[key];
    return items.find((item) => item.key === key).value;
  };

  const valueFor = (key) => {
    const text = rawValueFor(key);
    const str = Array.isArray(text) ? text.join(', ') : String(text == null ? '' : text);
    return str.trim() ? str : 'To be confirmed';
  };

  const handleBlur = useCallback(
    (key) => {
      setEdits((prev) => ({ ...prev, [key]: 'To be confirmed' }));
      onChange(key, 'To be confirmed');
    },
    [onChange]
  );

  if (!useChecklist && !brief) return null;

  const items = useChecklist
    ? checklist.map((item) => ({ key: item.key, label: item.label, value: item.value }))
    : Object.keys(brief).map((key) => ({
        key,
        label: FIELD_LABELS[key] || key,
        value: brief[key],
      }));

  const resolved = items.reduce((acc, item) => {
    acc[item.key] = valueFor(item.key);
    return acc;
  }, {});

  const briefText = items
    .map((item) => {
      const label = item.label;
      const text = Array.isArray(resolved[item.key]) ? resolved[item.key].join(', ') : String(resolved[item.key] == null ? '' : resolved[item.key]);
      return `${label}: ${text}`;
    })
    .join('\n');

  const handleChange = useCallback(
    (key, value) => {
      setEdits((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  return (
    <section className="panel">
      <div className="copy-header">
        <h2>Editable brief</h2>
        <CopyButton text={briefText} label="Copy brief" />
      </div>
      <p className="note">This draft is a starting point. Unresolved fields read "To be confirmed" — do not present an assumption as a fact.</p>
      {items.map((item) => (
        <div className="brief-field" key={item.key}>
          <label className="field-label" htmlFor={`brief-${item.key}`}>{item.label}</label>
          <textarea
            id={`brief-${item.key}`}
            value={valueFor(item.key)}
            onChange={(e) => handleChange(item.key, e.target.value)}
            onBlur={() => handleBlur(item.key)}
            rows={2}
          />
        </div>
      ))}
    </section>
  );
}

const FIELD_LABELS = {
  projectName: 'Project name',
  projectPurpose: 'Project purpose',
  deliverables: 'Deliverables',
  features: 'Features',
  targetAudience: 'Target audience',
  designRequirements: 'Design requirements',
  contentResponsibility: 'Content responsibility',
  deadline: 'Deadline',
  budget: 'Budget',
  numberOfPages: 'Number of pages',
  revisionRounds: 'Revision rounds',
  definitionOfDone: 'Definition of done',
};
