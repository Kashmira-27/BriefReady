import React from 'react';
import FindingCard from './FindingCard';

function dedupe(items) {
  const list = Array.isArray(items) ? items : [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') {
      result.push(item);
      continue;
    }
    const key = JSON.stringify([item.field ?? null, item.quote ?? null, item.start ?? null, item.end ?? null]);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export default function ReviewList({ confirmed, unclear, missing, excluded = [], selected, onSelect }) {
  const confirmedList = dedupe(confirmed);
  const unclearList = dedupe(unclear);
  const missingList = dedupe(missing);
  const excludedList = dedupe(excluded);

  const renderCards = (list, kind) => (
    <div className="list" role="list">
      {list.map((item, i) => (
        <FindingCard
          key={`${item?.field ?? ''}-${item?.quote ?? ''}-${item?.start ?? ''}-${item?.end ?? ''}-${i}`}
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
        {missingList.map((item, i) => (
          <li className="missing-chip" key={i} role="listitem">
            <span className="chip-pill missing">Missing</span>
            <span className="missing-name">{item?.text}</span>
            <span className="visually-hidden" aria-hidden="true">Not mentioned</span>
          </li>
        ))}
        {missingList.length === 0 && <li className="nothing">None.</li>}
      </ul>
    </>
  );

  return (
    <section className="panel findings">
      <h2>Findings</h2>
      <div>
        <h3>Confirmed ({confirmedList.length})</h3>
        {renderCards(confirmedList, 'confirmed')}
      </div>
      <div>
        <h3>Unclear ({unclearList.length})</h3>
        {renderCards(unclearList, 'unclear')}
      </div>
      {excludedList.length > 0 && (
        <div className="excluded-section">
          <h3>Mentioned but not needed ({excludedList.length})</h3>
          {renderCards(excludedList, 'excluded')}
        </div>
      )}
      <div>
        <h3>Missing ({missingList.length}): not mentioned in the request</h3>
        {renderMissing()}
      </div>
    </section>
  );
}
