import React from 'react';

export default function RequestInput({ value, onChange, onReview, onExample, loading, error, examples }) {
  return (
    <section className="panel input-card">
      {examples && examples.length > 0 && (
        <div className="examples-row">
          {examples.map((ex) => (
            <button
              key={ex.label}
              className="btn chip"
              onClick={() => onExample(ex.text)}
              disabled={loading}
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
      <div className="row-btns">
        <button
          className="btn primary"
          onClick={() => {
            if (loading || !value.trim()) return;
            onReview();
          }}
          aria-disabled={loading || !value.trim()}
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
