import React from 'react';

export default function ReadinessIndicator({ readiness }) {
  if (!readiness) return null;
  const { percentage, status, completeFields, totalFields, remainingFields } = readiness;
  const isReady = status === 'READY_FOR_REVIEW' && remainingFields === 0;

  return (
    <section className="panel readiness">
      <h2>Readiness</h2>
        <div className={`status ${isReady ? 'ready' : 'not-ready'}`}>
        {isReady ? 'Ready for review' : 'Needs clarification'}
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${percentage}%` }} />
      </div>
      <p className="meta">
        {completeFields} of {totalFields} fields complete — {remainingFields} field{remainingFields !== 1 ? 's' : ''} still need confirmation.
      </p>
      {!isReady && (
        <p className="note">Readiness is not claimed while fields remain incomplete.</p>
      )}
    </section>
  );
}
