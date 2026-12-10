import React, { useState, useCallback, useRef } from 'react';
import { analyze } from './lib/api';
import RequestInput from './components/RequestInput';
import OriginalPanel from './components/OriginalPanel';
import ReviewList from './components/ReviewList';
import TrustPanel from './components/TrustPanel';
import BriefEditor from './components/BriefEditor';
import ChecklistPanel from './components/ChecklistPanel';
import QuestionsList from './components/QuestionsList';
import { EXAMPLES } from './data/examples';

export default function App() {
  const [requestText, setRequestText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [briefEdits, setBriefEdits] = useState({});
  const [selectedFinding, setSelectedFinding] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const controllerRef = useRef(null);
  const timersRef = useRef({});

  const abort = useCallback(() => {
    if (controllerRef.current) {
      try { controllerRef.current.abort(); } catch {}
      controllerRef.current = null;
    }
    clearTimeout(timersRef.current.waking);
    clearTimeout(timersRef.current.timeout);
    timersRef.current = {};
  }, []);

  const handleExample = useCallback((text) => {
    setError(null);
    setRequestText(text);
  }, []);

  const handleReview = useCallback(async () => {
    if (!requestText.trim()) return;
    if (requestText.length > 12000) {
      setError('Your request must be 12,000 characters or fewer.');
      return;
    }
    abort();
    setError(null);
    setResult(null);
    setBriefEdits({});
    setSelectedFinding(null);
    setAnnouncement('Reviewing your request. Please wait.');
    setLoading(true);
    setServerWaking(false);

    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;

    timersRef.current.waking = setTimeout(() => {
      setServerWaking(true);
    }, 6000);

    timersRef.current.timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
      setLoading(false);
      setServerWaking(false);
      setError('The server took too long to respond. Please try again later.');
    }, 60000);

    try {
      const data = await analyze(requestText, { signal: controller.signal });
      clearTimeout(timersRef.current.waking);
      clearTimeout(timersRef.current.timeout);
      setResult(data);
      setAnnouncement('Review complete. Findings, brief, checklist and questions are ready.');
      setLoading(false);
      setServerWaking(false);
      controllerRef.current = null;
    } catch (err) {
      clearTimeout(timersRef.current.waking);
      clearTimeout(timersRef.current.timeout);
      timersRef.current = {};
      if (err.name === 'AbortError') {
        if (!timedOut) {
          setError('The server took too long to respond. Please try again later.');
          setAnnouncement('The server took too long to respond. Please try again later.');
        }
      } else {
        setError(err.message || 'Something went wrong.');
        setAnnouncement(err.message || 'Something went wrong.');
      }
      setResult(null);
      setLoading(false);
      setServerWaking(false);
      controllerRef.current = null;
    }
  }, [requestText, abort]);

  const handleSelectFinding = useCallback((item, kind) => {
    setSelectedFinding((prev) => {
      if (prev && prev.item === item && prev.kind === kind) return null;
      return { item, kind };
    });
  }, []);

  const handleBriefChange = useCallback((key, value) => {
    setBriefEdits((prev) => ({ ...prev, [key]: value }));
  }, []);

  const brief = result?.brief;
  const questions = result?.questions;
  const analysis = result?.analysis;
  const trustPanel = result?.trustPanel;
  const readiness = result?.readiness;
  const checklist = result?.checklist;

  const briefValue = (key) => briefEdits[key] !== undefined ? briefEdits[key] : brief?.[key];

  const resolvedBrief = brief
    ? Object.fromEntries(Object.keys(brief).map((key) => [key, briefValue(key)]))
    : null;

  const hasReview = result != null && !loading;

  const normalizeStatus = (s) => {
    const v = String(s || '').toUpperCase();
    if (v === 'CONFIRMED') return 'Confirmed';
    if (v === 'UNCLEAR') return 'Unclear';
    return 'Missing';
  };

  const checklistItems = Array.isArray(checklist) ? checklist : [];
  const confirmedCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Confirmed').length;
  const unclearCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Unclear').length;
  const missingCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Missing').length;

  const completeFields = readiness?.completeFields ?? confirmedCount;
  const totalFields = readiness?.totalFields ?? checklistItems.length;
  const percentage =
    readiness?.percentage ?? (totalFields ? Math.round((completeFields / totalFields) * 100) : 0);
  const remainingFields = readiness?.remainingFields ?? unclearCount + missingCount;
  const isReady = totalFields > 0 && remainingFields === 0;

  return (
    <div className="page">
      <div className="top-bar" />
      <header className="header">
        <h1>BriefReady</h1>
        <p className="tagline">Turn a client&apos;s project request into a trusted draft brief.</p>
      </header>

      <ul className="steps">
        <li><span className="step-num">1</span>Paste a request</li>
        <li><span className="step-num">2</span>Review what is confirmed, unclear and missing</li>
        <li><span className="step-num">3</span>Edit and copy the brief and questions</li>
      </ul>

      {error && <p className="error" role="alert">{error}</p>}
      <span className="visually-hidden" aria-live="polite">{announcement}</span>

      {loading && result == null ? (
        <div className="loading">
          <div className="spinner" aria-hidden="true" />
          <p>{serverWaking ? 'The server may be waking up. This can take up to a minute.' : 'Analyzing request…'}</p>
        </div>
      ) : (
        <>
          <RequestInput
            value={requestText}
            onChange={(e) => {
              setError(null);
              setRequestText(e.target.value);
            }}
            onReview={handleReview}
            onExample={handleExample}
            loading={loading}
            error={error}
            examples={EXAMPLES}
          />
          {hasReview && (
            <>
              <section className="summary-strip">
                <div className="progress-wrap">
                  <div className="progress-label">
                    <span>{percentage}% complete</span>
                    <span className="progress-sep">·</span>
                    <span>{completeFields} of {totalFields} fields complete</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${percentage}%` }} />
                  </div>
                  {remainingFields > 0 && (
                    <p className="status-line">Needs clarification</p>
                  )}
                </div>
                <div className="pills">
                  <span className="pill confirmed">Confirmed fields {confirmedCount}</span>
                  <span className="pill unclear">Unclear fields {unclearCount}</span>
                  <span className="pill missing">Missing fields {missingCount}</span>
                </div>
              </section>

              <div className="results fade-in">
                <div className="results-grid">
                  <section className="col original-wrap">
                    <OriginalPanel text={result.originalText} highlight={selectedFinding ? { start: selectedFinding.item.start, end: selectedFinding.item.end } : null} />
                  </section>
                  <section className="col">
                    <ReviewList
                      confirmed={analysis.confirmed}
                      unclear={analysis.unclear}
                      missing={analysis.missing}
                      excluded={analysis.excluded || []}
                      selected={selectedFinding}
                      onSelect={handleSelectFinding}
                    />
                  </section>
                </div>

                <div className="fields-row">
                  <BriefEditor brief={resolvedBrief} checklist={checklist} onChange={handleBriefChange} />
                  <ChecklistPanel brief={resolvedBrief} analysis={analysis} checklist={checklist} />
                </div>

                <QuestionsList questions={questions} />
                {trustPanel && <TrustPanel trustPanel={trustPanel} />}
              </div>
            </>
          )}

          {!hasReview && !error && !loading && (
            <div className="empty">
              <p>Paste a request above or try an example to see a review here.</p>
            </div>
          )}
        </>
      )}

    </div>
  );
}
