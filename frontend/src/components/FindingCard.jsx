import React from 'react';

export default function FindingCard({ item, kind, selected, onSelect }) {
  const safeItem = item && typeof item === 'object' ? item : {};
  const isClient = safeItem.source === 'client';
  const isAi = safeItem.source === 'ai';
  const hasOffsets =
    !isClient &&
    Number.isInteger(safeItem.start) &&
    Number.isInteger(safeItem.end) &&
    Boolean(safeItem.quote);
  const quoteText = safeItem.quote ? String(safeItem.quote) : null;
  const textValue = safeItem.text ? String(safeItem.text) : null;
  const offsets =
    typeof safeItem.start === 'number' && typeof safeItem.end === 'number'
      ? `Characters ${safeItem.start} to ${safeItem.end}`
      : '';

  const clientAnswer = textValue || quoteText || 'Not mentioned';

  let quote;
  if (isClient) {
    quote = clientAnswer;
  } else {
    quote = quoteText ? `"${quoteText}"` : 'Not mentioned';
  }

  const handleSelect = () => {
    if (hasOffsets) onSelect(safeItem, kind);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (hasOffsets) onSelect(safeItem, kind);
    }
  };

  const kindLabel = kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : '';

  return (
    <li
      className={`finding-card ${kind} ${selected ? 'selected' : ''}`}
      tabIndex={hasOffsets ? 0 : -1}
      role="button"
      aria-pressed={selected ? 'true' : 'false'}
      aria-label={`${kind}: ${quote} ${offsets}`}
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
    >
      <div className="finding-header">
        <span className={`finding-pill ${kind}`}>{kindLabel}</span>
        {isClient && <span className="finding-pill client-badge">Answered by client</span>}
        {isAi && <span className="finding-pill ai-badge">AI suggestion</span>}
        {offsets && !isClient && <span className="finding-range">{offsets}</span>}
      </div>
      <p className="finding-quote">{quote}</p>
      {isClient ? (
        <>
          {quoteText && textValue && quoteText !== textValue && (
            <p className="finding-range">Answer: {quoteText}</p>
          )}
        </>
      ) : (
        <>
          {!hasOffsets && quoteText && !isAi && (
            <p className="finding-nothing">Cannot highlight — no verified quote in the text.</p>
          )}
          {textValue && textValue !== quoteText && (
            <p className="finding-range" style={{ fontSize: '12px' }}>{textValue}</p>
          )}
        </>
      )}
    </li>
  );
}
