import React from 'react';

export default function TrustPanel({ trustPanel, verifiedQuotesList, ai }) {
  if (!trustPanel) return null;
  const { confirmedFields, unclearFields, missingFields, verifiedQuotes, rejectedQuotes, totalExtractedFindings, excludedItems = 0 } = trustPanel;
  const textQuotesCount = Array.isArray(verifiedQuotesList)
    ? verifiedQuotesList.filter((item) => item && item.source !== 'client' && typeof item.start === 'number').length
    : verifiedQuotes;
  const aiKept = ai && Array.isArray(ai.suggestions) ? ai.suggestions.length : 0;
  const aiSetAside = ai && typeof ai.setAside === 'number' ? ai.setAside : 0;

  return (
    <section className="panel">
      <h2>Trust panel</h2>
      <div className="trust">
        <div className="stat">
          <div className="value">{totalExtractedFindings}</div>
          <div className="caption">Client points found</div>
        </div>
        <div className="stat">
          <div className="value">{textQuotesCount}</div>
          <div className="caption">Quotes found in your text</div>
        </div>
        <div className="stat">
          <div className="value">{rejectedQuotes}</div>
          <div className="caption">Suggestions set aside (quote not found)</div>
        </div>
        <div className="stat">
          <div className="value">{excludedItems}</div>
          <div className="caption">Explicitly ruled out</div>
        </div>
      </div>
      <div className="stat-group">
        <p className="stat-title">Checklist fields</p>
        <div className="trust">
          <div className="stat">
            <div className="value">{confirmedFields}</div>
            <div className="caption">Confirmed</div>
          </div>
          <div className="stat">
            <div className="value">{unclearFields}</div>
            <div className="caption">Unclear</div>
          </div>
          <div className="stat">
            <div className="value">{missingFields}</div>
            <div className="caption">Missing</div>
          </div>
        </div>
        <p className="stat-note">Confirmed, Unclear and Missing counts are per checklist field from the server.</p>
      </div>
      {ai && ai.used && (
        <p className="ai-trust-line">{`AI suggestions kept: ${aiKept}, set aside: ${aiSetAside}`}</p>
      )}
    </section>
  );
}
