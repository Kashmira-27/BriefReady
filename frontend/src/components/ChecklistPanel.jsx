import React from 'react';
import CopyButton from './CopyButton';
import { clientBadgeInfo } from '../lib/clientFlow.js';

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

const FIELD_KEYS = [
  'projectName',
  'projectPurpose',
  'deliverables',
  'features',
  'targetAudience',
  'designRequirements',
  'contentResponsibility',
  'deadline',
  'budget',
  'numberOfPages',
  'revisionRounds',
  'definitionOfDone',
];

const UNCLEAR_CATEGORY_TO_KEY = {
  vague_deadline: 'deadline',
  vague: 'designRequirements',
};

const statusColor = {
  Confirmed: '#1a7e1a',
  Unclear: '#8a5a00',
  Missing: '#666',
};

function normalizeStatus(s) {
  const v = String(s || '').toUpperCase();
  if (v === 'CONFIRMED') return 'Confirmed';
  if (v === 'UNCLEAR') return 'Unclear';
  return 'Missing';
}

function constraintKey(text) {
  if (/before|by|on|deadline|deliver/iu.test(text)) return 'deadline';
  if (/budget|price|cost|currency|[$₹€£]/iu.test(text)) return 'budget';
  if (/pages?/iu.test(text)) return 'numberOfPages';
  return null;
}

function confirmedKeysFor(item) {
  const category = item.category;
  if (category === 'deliverable') return ['deliverables', 'projectPurpose'];
  if (category === 'feature') return ['features'];
  if (category === 'responsibility_content') return ['contentResponsibility'];
  if (category === 'revision') return ['revisionRounds'];
  if (category === 'constraint') {
    const k = constraintKey(item.text);
    return k ? [k] : [];
  }
  return [];
}

function fieldValueText(value) {
  if (Array.isArray(value)) return value.join(', ');
  return value == null ? '' : String(value);
}

export default function ChecklistPanel({ brief, analysis, checklist }) {
  const useChecklist = Array.isArray(checklist) && checklist.length > 0;

  const checklistText = useChecklist
    ? checklist
        .map((item) => `${item.label}: ${normalizeStatus(item.status)}`)
        .join('\n')
    : FIELD_KEYS.map((key) => `${FIELD_LABELS[key]}: Missing`).join('\n');

  if (useChecklist) {
    return (
      <section className="panel checklist">
        <div className="copy-header">
          <h2>Deliverables checklist</h2>
          <CopyButton text={checklistText} label="Copy checklist" />
        </div>
        {checklist.map((item) => {
          const status = normalizeStatus(item.status);
          const value = fieldValueText(item.value);
          const badge = clientBadgeInfo(analysis, item.key);
          return (
            <div className="item" key={item.key || item.label}>
              <span className="text">{item.label}</span>
              <span className={`status-pill ${status.toLowerCase()}`}>{status}</span>
              {badge.client && (
                <span className="client-answer-badge">
                  {badge.stillUnclear ? 'Client answer, still unclear' : 'Client answer'}
                </span>
              )}
              {value && value !== 'To be confirmed' && (
                <span className="meta" style={{ marginLeft: 8, fontSize: '12px', color: '#666' }}>
                  {value}
                </span>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  const confirmed = (analysis && analysis.confirmed) || [];
  const unclear = (analysis && analysis.unclear) || [];

  const unclearKeys = new Set();
  for (const u of unclear) {
    const k = UNCLEAR_CATEGORY_TO_KEY[u.category];
    if (k) unclearKeys.add(k);
  }

  const confirmedKeys = new Set();
  for (const c of confirmed) {
    for (const k of confirmedKeysFor(c)) confirmedKeys.add(k);
  }

  const statusFor = (key) => {
    if (unclearKeys.has(key)) return 'Unclear';
    if (confirmedKeys.has(key)) return 'Confirmed';
    return 'Missing';
  };

  if (FIELD_KEYS.length === 0) {
    return (
      <section className="panel checklist">
        <div className="copy-header">
          <h2>Deliverables checklist</h2>
          <CopyButton text={checklistText} label="Copy checklist" />
        </div>
        <p className="empty">No fields to show.</p>
      </section>
    );
  }

  return (
    <section className="panel checklist">
      <div className="copy-header">
        <h2>Deliverables checklist</h2>
        <CopyButton text={checklistText} label="Copy checklist" />
      </div>
      {FIELD_KEYS.map((key) => {
        const status = statusFor(key);
        const value = brief && brief[key];
        const text = fieldValueText(value);
        const badge = clientBadgeInfo(analysis, key);
        return (
          <div className="item" key={key}>
            <span className="text">{FIELD_LABELS[key]}</span>
            <span className={`status-pill ${status.toLowerCase()}`}>{status}</span>
            {badge.client && (
              <span className="client-answer-badge">
                {badge.stillUnclear ? 'Client answer, still unclear' : 'Client answer'}
              </span>
            )}
            {text && text !== 'To be confirmed' && (
              <span className="meta" style={{ marginLeft: 8, fontSize: '12px', color: '#666' }}>
                {text}
              </span>
            )}
          </div>
        );
      })}
    </section>
  );
}
