import React, { useEffect, useMemo, useState } from 'react';
import CopyButton from '../components/CopyButton';
import { decodeLink, encodeReply, validateAnswers } from '../lib/replyLink.js';

const FIELD_CONFIG = {
  deadline: { question: 'When do you need it by?', kind: 'date' },
  budget: { question: 'What is your budget?', kind: 'amount' },
  pages: { question: 'How many pages do you need?', kind: 'pages' },
  features: { question: 'What should it be able to do?', kind: 'textarea' },
  content: {
    question: 'Who will provide the text and photos?',
    kind: 'radio',
    options: [
      { label: 'I will provide them', value: 'client will provide' },
      { label: 'The freelancer should write them', value: 'team will write' },
      { label: 'We will share the work', value: 'shared responsibility' },
    ],
  },
  design: {
    question: 'Which style do you prefer?',
    kind: 'design',
    options: [
      { label: 'Minimal', value: 'minimal' },
      { label: 'Corporate', value: 'corporate' },
      { label: 'Bold', value: 'bold' },
      { label: 'Playful', value: 'playful' },
      { label: 'Modern', value: 'modern' },
      { label: 'Clean', value: 'clean' },
    ],
  },
  revisions: {
    question: 'How many rounds of changes do you expect?',
    kind: 'radio',
    options: [
      { label: '1', value: '1' },
      { label: '2', value: '2' },
      { label: '3', value: '3' },
      { label: 'Unlimited', value: 'unlimited' },
    ],
  },
  definition_of_done: { question: 'How will you know the work is finished?', kind: 'textarea' },
  domain_hosting: {
    question: 'Do you already have a domain name and hosting?',
    kind: 'radio',
    options: [
      { label: 'I will provide them', value: 'client will provide' },
      { label: 'The freelancer should provide them', value: 'team will provide' },
      { label: 'Not required', value: 'not required' },
    ],
  },
  company_name: { question: 'What is the business or company name?', kind: 'text' },
  usage: {
    question: 'Where will it be used?',
    kind: 'usage',
    options: ['Web', 'Print', 'Social media', 'Packaging'],
  },
  file_formats: {
    question: 'Which file formats do you need?',
    kind: 'fileFormats',
    options: ['PNG', 'SVG', 'PDF'],
  },
  concepts: { question: 'How many design options would you like to see?', kind: 'concepts' },
};

const CURRENCY_OPTIONS = [
  { code: 'INR', label: '₹ (INR)' },
  { code: 'USD', label: '$ (USD)' },
  { code: 'EUR', label: '€ (EUR)' },
  { code: 'GBP', label: '£ (GBP)' },
];

function emptyCardState(defaultCurrency = 'INR') {
  return { value: '', optionValue: '', otherText: '', checkedValues: [], currency: defaultCurrency, unsure: false };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function normalizeTextValue(value) {
  return typeof value === 'string' ? value.replace(/[\r\n\t]+/g, ' ').trim() : value;
}

function deriveAnswer(field, config, state, tomorrow, defaultCurrency = 'INR') {
  const safeState = state || emptyCardState(defaultCurrency);
  if (safeState.unsure) {
    return { attempted: true, valid: true, answer: { field, type: 'unsure', value: '' } };
  }

  const rawValue = typeof safeState.value === 'string' ? safeState.value : '';

  if (config.kind === 'date') {
    if (rawValue.trim() === '') return { attempted: false, valid: false };
    const result = validateAnswers([{ field, type: 'date', value: rawValue }]);
    if (result.ok && rawValue >= tomorrow) {
      return { attempted: true, valid: true, answer: result.answers[0] };
    }
    return { attempted: true, valid: false, error: 'Please choose a future date.' };
  }

  if (config.kind === 'amount') {
    if (rawValue.trim() === '') return { attempted: false, valid: false };
    const amount = Number(rawValue);
    const currency = safeState.currency || defaultCurrency;
    const payload = currency && currency !== 'INR'
      ? { field, type: 'amount', value: amount, currency }
      : { field, type: 'amount', value: amount };
    const result = validateAnswers([payload]);
    if (result.ok) return { attempted: true, valid: true, answer: result.answers[0] };
    return { attempted: true, valid: false, error: 'Please enter an amount above zero.' };
  }

  if (config.kind === 'pages' || config.kind === 'concepts') {
    if (rawValue.trim() === '') return { attempted: false, valid: false };
    const trimmed = rawValue.trim();
    if (/^\d+$/.test(trimmed)) {
      const count = Number.parseInt(trimmed, 10);
      if (Number.isSafeInteger(count) && count >= 1) {
        const text = config.kind === 'pages' ? `${count} pages` : `${count} concepts`;
        return { attempted: true, valid: true, answer: { field, type: 'text', value: text } };
      }
    }
    return { attempted: true, valid: false, error: 'Please enter a whole number of 1 or more.' };
  }

  if (config.kind === 'text' || config.kind === 'textarea') {
    if (normalizeTextValue(rawValue) === '') return { attempted: false, valid: false };
    const result = validateAnswers([{ field, type: 'text', value: normalizeTextValue(rawValue) }]);
    if (result.ok) return { attempted: true, valid: true, answer: result.answers[0] };
    return { attempted: true, valid: false, error: 'Please keep your answer to 500 characters or fewer.' };
  }

  if (config.kind === 'radio') {
    if (!safeState.optionValue) return { attempted: false, valid: false };
    return { attempted: true, valid: true, answer: { field, type: 'option', value: safeState.optionValue } };
  }

  if (config.kind === 'design') {
    if (!safeState.optionValue) return { attempted: false, valid: false };
    if (safeState.optionValue === '__other') {
      const other = typeof safeState.otherText === 'string' ? safeState.otherText : '';
      if (normalizeTextValue(other) === '') return { attempted: false, valid: false };
      const result = validateAnswers([{ field, type: 'text', value: normalizeTextValue(other) }]);
      if (result.ok) return { attempted: true, valid: true, answer: result.answers[0] };
      return { attempted: true, valid: false, error: 'Please keep your answer to 500 characters or fewer.' };
    }
    return { attempted: true, valid: true, answer: { field, type: 'option', value: safeState.optionValue } };
  }

  if (config.kind === 'usage' || config.kind === 'fileFormats') {
    const checked = Array.isArray(safeState.checkedValues) ? safeState.checkedValues : [];
    const selectedInOrder = config.options.filter((label) => checked.includes(label));
    if (selectedInOrder.length === 0) return { attempted: false, valid: false };
    const text =
      config.kind === 'usage'
        ? selectedInOrder.map((label) => label.toLowerCase()).join(', ')
        : selectedInOrder.join(', ');
    return { attempted: true, valid: true, answer: { field, type: 'text', value: text } };
  }

  return { attempted: false, valid: false };
}

export default function ClientReply() {
  const decoded = decodeLink(window.location.hash);
  const fields = decoded.ok ? decoded.fields : [];
  const defaultCurrency = decoded.ok && decoded.currency ? decoded.currency : 'INR';

  const [cardState, setCardState] = useState(() => {
    const initial = {};
    for (const field of fields) initial[field] = emptyCardState(defaultCurrency);
    return initial;
  });
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Project questions';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const tomorrow = useMemo(() => {
    const now = new Date();
    return formatLocalDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  }, []);

  const derived = fields.map((field) => {
    const config = FIELD_CONFIG[field];
    const state = cardState[field] || emptyCardState(defaultCurrency);
    const result = config ? deriveAnswer(field, config, state, tomorrow, defaultCurrency) : { attempted: false, valid: false };
    return { field, config, state, ...result };
  });

  const answers = derived.filter((d) => d.valid && d.answer).map((d) => d.answer);
  const invalidMessages = derived.filter((d) => d.attempted && !d.valid && d.error).map((d) => d.error);
  const validationMessage = invalidMessages[0] || codeError;

  const updateCard = (field, patch) => {
    setCardState((prev) => ({
      ...prev,
      [field]: { ...(prev[field] || emptyCardState()), ...patch },
    }));
    setCode('');
    setCodeError('');
  };

  const handleCreateCode = () => {
    if (invalidMessages.length > 0) {
      setCode('');
      setCodeError(invalidMessages[0]);
      return;
    }
    if (answers.length === 0) return;
    try {
      setCode(encodeReply(answers));
      setCodeError('');
    } catch {
      setCode('');
      setCodeError('Please check your answers and try again.');
    }
  };

  if (!decoded.ok) {
    return (
      <div className="page client-page">
        <div className="top-bar" />
        <main>
          <section className="panel">
            <h1>Project questions</h1>
            <p>This link is not valid or has been cut off. Please ask for a new link.</p>
          </section>
        </main>
      </div>
    );
  }

  const renderNotSure = (field, state) => (
    <label className="client-choice" htmlFor={`${field}-unsure`}>
      <input
        id={`${field}-unsure`}
        type="radio"
        name={`${field}-answer`}
        checked={Boolean(state.unsure)}
        onChange={() => updateCard(field, { unsure: true })}
      />
      <span>Not sure yet</span>
    </label>
  );

  const renderField = ({ field, config, state }) => {
    if (!config) return null;
    const question = config.question;

    if (config.kind === 'radio' || config.kind === 'design') {
      return (
        <section className="panel client-card" key={field}>
          <fieldset className="client-fieldset">
            <legend>{question}</legend>
            {config.options.map((option, i) => {
              const id = `${field}-opt-${i}`;
              return (
                <label className="client-choice" htmlFor={id} key={option.value}>
                  <input
                    id={id}
                    type="radio"
                    name={`${field}-answer`}
                    checked={!state.unsure && state.optionValue === option.value}
                    onChange={() => updateCard(field, { optionValue: option.value, unsure: false })}
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
            {config.kind === 'design' && (
              <>
                <label className="client-choice" htmlFor={`${field}-opt-other`}>
                  <input
                    id={`${field}-opt-other`}
                    type="radio"
                    name={`${field}-answer`}
                    checked={!state.unsure && state.optionValue === '__other'}
                    onChange={() => updateCard(field, { optionValue: '__other', unsure: false })}
                  />
                  <span>Something else</span>
                </label>
                {!state.unsure && state.optionValue === '__other' && (
                  <div className="client-other">
                    <label className="client-question" htmlFor={`${field}-other`}>
                      Describe something else
                    </label>
                    <input
                      id={`${field}-other`}
                      className="client-input"
                      type="text"
                      value={state.otherText}
                      onChange={(e) => updateCard(field, { otherText: e.target.value, unsure: false })}
                    />
                  </div>
                )}
              </>
            )}
            {renderNotSure(field, state)}
          </fieldset>
        </section>
      );
    }

    if (config.kind === 'usage' || config.kind === 'fileFormats') {
      const checkedValues = Array.isArray(state.checkedValues) ? state.checkedValues : [];
      return (
        <section className="panel client-card" key={field}>
          <fieldset className="client-fieldset">
            <legend>{question}</legend>
            {config.options.map((label, i) => {
              const id = `${field}-check-${i}`;
              const checked = checkedValues.includes(label);
              return (
                <label className="client-choice" htmlFor={id} key={label}>
                  <input
                    id={id}
                    type="checkbox"
                    name={`${field}-check`}
                    checked={checked}
                    onChange={(e) => {
                      const nextChecked = e.target.checked
                        ? [...checkedValues.filter((v) => v !== label), label]
                        : checkedValues.filter((v) => v !== label);
                      updateCard(field, { checkedValues: nextChecked, unsure: false });
                    }}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
            {renderNotSure(field, state)}
          </fieldset>
        </section>
      );
    }

    const inputId = `${field}-input`;
    let control;
    if (config.kind === 'date') {
      control = (
        <input
          id={inputId}
          className="client-input"
          type="date"
          min={tomorrow}
          value={state.value}
          onChange={(e) => updateCard(field, { value: e.target.value, unsure: false })}
        />
      );
    } else if (config.kind === 'amount') {
      const selectedCurrency = state.currency || defaultCurrency;
      control = (
        <div className="client-amount-row">
          <select
            id={`${field}-currency`}
            className="client-currency-select"
            aria-label="Budget currency"
            value={selectedCurrency}
            onChange={(e) => updateCard(field, { currency: e.target.value, unsure: false })}
          >
            {CURRENCY_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>{opt.label}</option>
            ))}
          </select>
          <input
            id={inputId}
            className="client-input"
            type="number"
            min="1"
            step="any"
            inputMode="decimal"
            value={state.value}
            onChange={(e) => updateCard(field, { value: e.target.value, unsure: false })}
          />
        </div>
      );
    } else if (config.kind === 'pages' || config.kind === 'concepts') {
      control = (
        <input
          id={inputId}
          className="client-input"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          value={state.value}
          onChange={(e) => updateCard(field, { value: e.target.value, unsure: false })}
        />
      );
    } else if (config.kind === 'textarea') {
      control = (
        <textarea
          id={inputId}
          className="client-input"
          rows="4"
          value={state.value}
          onChange={(e) => updateCard(field, { value: e.target.value, unsure: false })}
        />
      );
    } else {
      control = (
        <input
          id={inputId}
          className="client-input"
          type="text"
          value={state.value}
          onChange={(e) => updateCard(field, { value: e.target.value, unsure: false })}
        />
      );
    }

    return (
      <section className="panel client-card" key={field}>
        <label className="client-question" htmlFor={inputId}>
          {question}
        </label>
        {control}
        {renderNotSure(field, state)}
      </section>
    );
  };

  return (
    <div className="page client-page">
      <div className="top-bar" />
      <main>
        <h1>A few quick questions about your project</h1>
        <p className="client-intro">
          {"Answer what you can. Choose 'Not sure yet' if you do not know. Nothing you type is stored or sent anywhere. At the end you get a short code to send back."}
        </p>

        {derived.map((item) => renderField(item))}

        <p className="client-summary" aria-live="polite">
          {`You answered ${answers.length} of ${fields.length} questions`}
        </p>

        {validationMessage && (
          <p className="client-error" role="alert">
            {validationMessage}
          </p>
        )}

        <button
          type="button"
          className="btn primary client-create"
          disabled={answers.length === 0}
          onClick={handleCreateCode}
        >
          Create my reply code
        </button>

        {code && (
          <section className="panel client-code" aria-label="Your reply code">
            <label className="client-question" htmlFor="reply-code">
              Your reply code
            </label>
            <textarea id="reply-code" className="client-input client-code-box" readOnly rows="5" value={code} />
            <div className="client-code-actions">
              <CopyButton text={code} label="Copy code" />
            </div>
            <p>Send this code back to the person who sent you the link, for example on WhatsApp. Nothing has been sent yet.</p>
          </section>
        )}
      </main>
    </div>
  );
}
