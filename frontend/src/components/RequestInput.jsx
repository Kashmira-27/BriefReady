import React, { useEffect } from 'react';

export default function RequestInput({ value, onChange, onReview, onExample, loading, error, examples, useAi = false, onUseAiChange }) {
  const textValue = typeof value === 'string' ? value : '';
  const tooLongForAi = textValue.length > 4000;

  useEffect(() => {
    if (tooLongForAi && useAi && typeof onUseAiChange === 'function') {
      onUseAiChange(false);
    }
  }, [tooLongForAi, useAi, onUseAiChange]);

  return (
    <section className="panel input-card">
      {examples && examples.length > 0 && (
        <div className="examples-row">
          {examples.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className="btn chip"
              onClick={() => onExample(ex.text)}
            >
              {ex.label}
            </button>
          ))}
        </div>
      )}
      <h2>Paste a client request</h2>
      <label className="visually-hidden" htmlFor="request-text">Client request</label>
      <textarea
        id="request-text"
        className="request-field"
        value={value}
        onChange={onChange}
        placeholder="Paste the client&apos;s project request here..."
        disabled={loading}
      />
      <div className="ai-option">
        <label className="ai-option-label" htmlFor="use-ai">
          <input
            id="use-ai"
            type="checkbox"
            checked={Boolean(useAi) && !tooLongForAi}
            disabled={tooLongForAi || loading}
            onChange={(e) => {
              if (typeof onUseAiChange === 'function') onUseAiChange(e.target.checked);
            }}
          />
          <span>Also ask AI for extra suggestions (optional)</span>
        </label>
        <p className="note ai-option-note">
          If switched on, your text is sent to an AI provider (Google Gemini) for this review. Do not paste confidential or personal data. The checklist and brief never depend on AI.
        </p>
        {tooLongForAi && <p className="note ai-length-hint">AI works on requests up to 4,000 characters</p>}
      </div>
      <div className="row-btns">
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            if (loading) return;
            onReview();
          }}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Reviewing…
            </>
          ) : (
            'Review'
          )}
        </button>
      </div>
      <p className="note">Only the text pasted here is analyzed, so include any earlier conversation details that matter. Nothing is stored.</p>
    </section>
  );
}
