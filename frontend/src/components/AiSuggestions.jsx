import React from 'react';
import { aiStatusMessage, findQuoteOffset } from '../lib/aiView.js';

export default function AiSuggestions({ ai, originalText, selected, onSelect }) {
  const suggestions = ai && Array.isArray(ai.suggestions) ? ai.suggestions : [];
  const statusMessage = aiStatusMessage(ai);
  if (!statusMessage && suggestions.length === 0) return null;

  const handleKeyDown = (event, suggestion, offset) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (offset && typeof onSelect === 'function') onSelect(suggestion, offset);
    }
  };

  return (
    <section className="panel ai-suggestions">
      <h2>AI suggestions (not part of the checklist)</h2>
      {statusMessage && <p className="ai-status-message">{statusMessage}</p>}
      {suggestions.length > 0 && (
        <div className="list" role="list">
          {suggestions.map((rawSuggestion, i) => {
            const suggestion = rawSuggestion && typeof rawSuggestion === 'object' ? rawSuggestion : {};
            const quoteText = suggestion.quote ? String(suggestion.quote) : '';
            const offset = findQuoteOffset(originalText, quoteText);
            const isSelected = Boolean(
              selected &&
                selected.kind === 'ai' &&
                selected.item &&
                selected.item.quote === quoteText &&
                offset &&
                selected.item.start === offset.start &&
                selected.item.end === offset.end
            );
            const clickable = Boolean(offset);
            return (
              <div
                key={i}
                className={`finding-card ai-suggestion ${isSelected ? 'selected' : ''}`}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : -1}
                aria-pressed={clickable ? (isSelected ? 'true' : 'false') : undefined}
                aria-label={clickable ? `AI suggestion: "${quoteText}"` : undefined}
                onClick={() => {
                  if (clickable && typeof onSelect === 'function') onSelect(suggestion, offset);
                }}
                onKeyDown={(event) => handleKeyDown(event, suggestion, offset)}
              >
                <div className="finding-header">
                  <span className="finding-pill ai-badge">AI</span>
                </div>
                <p className="finding-quote">{`"${quoteText}"`}</p>
                {suggestion.reason ? <p className="ai-suggestion-reason">{String(suggestion.reason)}</p> : null}
                {suggestion.question ? <p className="ai-suggestion-question">{String(suggestion.question)}</p> : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
