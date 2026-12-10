import React from 'react';
import FindingCard from './FindingCard';

export default function ReviewList({ confirmed, unclear, missing, excluded = [], selected, onSelect }) {
  const renderCards = (list, kind) => (
    <div className="list" role="list">
      {list.map((item, i) => (
        <FindingCard
          key={i}
          item={item}
          kind={kind}
          selected={
            selected &&
            selected.kind === kind &&
            selected.item === item
          }
          onSelect={onSelect}
        />
      ))}
      {list.length === 0 && <p className="nothing">None.</p>}
    </div>
  );

  const renderMissing = () => (
    <>
      <ul className="missing-list" role="list">
        {missing.map((item, i) => (
          <li className="missing-chip" key={i} role="listitem">
            <span className="chip-pill missing">Missing</span>
            <span className="missing-name">{item.text}</span>
            <span className="visually-hidden" aria-hidden="true">Not mentioned</span>
          </li>
        ))}
        {missing.length === 0 && <li className="nothing">None.</li>}
      </ul>
    </>
  );

  return (
    <section className="panel findings">
      <h2>Findings</h2>
      <div>
        <h3>Confirmed ({confirmed.length})</h3>
        {renderCards(confirmed, 'confirmed')}
      </div>
      <div>
        <h3>Unclear ({unclear.length})</h3>
        {renderCards(unclear, 'unclear')}
      </div>
      <div>
        <h3>Excluded ({excluded.length})</h3>
        {renderCards(excluded, 'excluded')}
      </div>
      <div>
        <h3>Missing ({missing.length}): not mentioned in the request</h3>
        {renderMissing()}
      </div>
    </section>
  );
}
