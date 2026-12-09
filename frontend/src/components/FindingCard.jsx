import React from 'react';

export default function FindingCard({ item, kind, selected, onSelect }) {
  const hasOffsets =
    typeof item.start === 'number' &&
    typeof item.end === 'number' &&
    item.quote;
  const quote = item.quote ? `"${item.quote}"` : 'Not mentioned';
  const offsets =
    typeof item.start === 'number' && typeof item.end === 'number'
      ? `Characters ${item.start} to ${item.end}`
      : '';

  const handleSelect = () => {
    if (hasOffsets) onSelect(item, kind);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (hasOffsets) onSelect(item, kind);
    }
  };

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
        <span className={`finding-pill ${kind}`}>{kind.charAt(0).toUpperCase() + kind.slice(1)}</span>
        {offsets && <span className="finding-range">{offsets}</span>}
      </div>
      <p className="finding-quote">{quote}</p>
      {!hasOffsets && <p className="finding-nothing">Cannot highlight — no verified quote in the text.</p>}
      {item.text && item.text !== item.quote && (
        <p className="finding-range" style={{ fontSize: '12px' }}>{item.text}</p>
      )}
    </li>
  );
}
