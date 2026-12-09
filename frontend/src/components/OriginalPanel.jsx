import React, { useEffect, useRef } from 'react';

function renderParts(text, highlight, markRef) {
  if (!text) return '';
  if (!highlight) return text;
  const { start, end } = highlight;
  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end > text.length ||
    start >= end
  ) {
    return text;
  }
  return (
    <>
      {text.slice(0, start)}
      <mark ref={markRef}>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export default function OriginalPanel({ text, highlight }) {
  const markRef = useRef(null);

  useEffect(() => {
    if (highlight && markRef.current) {
      markRef.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [highlight, text]);

  return (
    <section className="panel">
      <h2>Original request</h2>
      <div className="field">
        {renderParts(text, highlight, markRef)}
      </div>
    </section>
  );
}
