import React, { useEffect, useRef } from 'react';
import { splitHighlight } from '../lib/highlight.js';

export default function OriginalPanel({ text, highlight }) {
  const markRef = useRef(null);
  const safeText = typeof text === 'string' ? text : '';
  const parts = highlight ? splitHighlight(safeText, highlight.start, highlight.end) : null;

  useEffect(() => {
    if (parts && markRef.current) {
      markRef.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [highlight, text, parts]);

  return (
    <section className="panel">
      <h2>Original request</h2>
      <div className="field original-text">
        {parts ? (
          <>
            {parts.before}
            <mark ref={markRef}>{parts.match}</mark>
            {parts.after}
          </>
        ) : (
          safeText
        )}
      </div>
    </section>
  );
}
