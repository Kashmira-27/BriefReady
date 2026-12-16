import React, { useState, useCallback, useRef } from 'react';
import { analyze, merge } from './lib/api';
import {
  buildLinkFields,
  keepPreviousAi,
  readinessChange,
  clientBadgeInfo,
  buildAppliedBanner,
  applyBriefEditsToChecklist,
  computeReadinessFromChecklist,
} from './lib/clientFlow.js';
import RequestInput from './components/RequestInput';
import OriginalPanel from './components/OriginalPanel';
import ReviewList from './components/ReviewList';
import AiSuggestions from './components/AiSuggestions';
import TrustPanel from './components/TrustPanel';
import BriefEditor from './components/BriefEditor';
import ChecklistPanel from './components/ChecklistPanel';
import QuestionsList from './components/QuestionsList';
import ClientLink from './components/ClientLink';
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
  const [useAi, setUseAi] = useState(false);
  const [reviewUsedAi, setReviewUsedAi] = useState(false);
  const [loadingUseAi, setLoadingUseAi] = useState(false);
  const [reviewedText, setReviewedText] = useState(null);
  const [originalResult, setOriginalResult] = useState(null);
  const [baselineReadiness, setBaselineReadiness] = useState(null);
  const [clientAnswers, setClientAnswers] = useState([]);
  const [clientAskedFields, setClientAskedFields] = useState([]);
  const [appliedBanner, setAppliedBanner] = useState(null);
  const [editedSinceResult, setEditedSinceResult] = useState(false);
  const [reviewSeq, setReviewSeq] = useState(0);

  const controllerRef = useRef(null);
  const timersRef = useRef({});
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const mergeInFlightRef = useRef(false);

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
    if (inFlightRef.current) {
      requestIdRef.current += 1;
      inFlightRef.current = false;
      abort();
      setLoading(false);
      setServerWaking(false);
      setLoadingUseAi(false);
    }
    setError(null);
    setRequestText(text);
  }, [abort]);

  const handleTextChange = useCallback((e) => {
    const value = e.target.value;
    setError(null);
    setRequestText(value);
    if (value.length > 4000) {
      setUseAi(false);
    }
  }, []);

  const handleReview = useCallback(async () => {
    if (inFlightRef.current) return;
    if (!requestText.trim()) {
      setError('Please paste a client request first.');
      setAnnouncement('Please paste a client request first.');
      return;
    }
    if (requestText.length > 12000) {
      setError('Your request must be 12,000 characters or fewer.');
      return;
    }
    const myId = ++requestIdRef.current;
    inFlightRef.current = true;
    const requestedAi = Boolean(useAi) && requestText.length <= 4000;
    const sentText = requestText;
    abort();
    setError(null);
    setResult(null);
    setBriefEdits({});
    setSelectedFinding(null);
    setReviewedText(null);
    setOriginalResult(null);
    setBaselineReadiness(null);
    setClientAnswers([]);
    setClientAskedFields([]);
    setAppliedBanner(null);
    setEditedSinceResult(false);
    setReviewUsedAi(requestedAi);
    setLoadingUseAi(requestedAi);
    setAnnouncement(
      requestedAi
        ? 'Reviewing with AI, this can take up to 15 seconds...'
        : 'Reviewing your request. Please wait.'
    );
    setLoading(true);
    setServerWaking(false);

    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;

    timersRef.current.waking = setTimeout(() => {
      if (requestIdRef.current !== myId) return;
      setServerWaking(true);
    }, 6000);

    timersRef.current.timeout = setTimeout(() => {
      if (requestIdRef.current !== myId) return;
      timedOut = true;
      controller.abort();
      setLoading(false);
      setServerWaking(false);
      setError('The server took too long to respond. Please try again later.');
    }, 60000);

    try {
      const data = await analyze(sentText, { useAi: requestedAi, signal: controller.signal });
      if (requestIdRef.current !== myId) return;
      clearTimeout(timersRef.current.waking);
      clearTimeout(timersRef.current.timeout);
      setResult(data);
      setReviewedText(sentText);
      setReviewSeq((n) => n + 1);
      setOriginalResult(data);
      setBaselineReadiness(data.readiness || null);
      setClientAnswers([]);
      setClientAskedFields([]);
      setAppliedBanner(null);
      setEditedSinceResult(false);
      setBriefEdits({});
      setAnnouncement('Review complete. Findings, brief, checklist and questions are ready.');
      setLoading(false);
      setServerWaking(false);
      controllerRef.current = null;
      inFlightRef.current = false;
    } catch (err) {
      if (requestIdRef.current !== myId) return;
      clearTimeout(timersRef.current.waking);
      clearTimeout(timersRef.current.timeout);
      timersRef.current = {};
      inFlightRef.current = false;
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
  }, [requestText, useAi, abort]);

  const handleSelectFinding = useCallback((item, kind) => {
    setSelectedFinding((prev) => {
      if (prev && prev.item === item && prev.kind === kind) return null;
      return { item, kind };
    });
  }, []);

  const handleSelectAiSuggestion = useCallback((suggestion, offset) => {
    if (!offset || !Number.isInteger(offset.start) || !Number.isInteger(offset.end)) return;
    const quote = suggestion && suggestion.quote ? String(suggestion.quote) : '';
    const item = { quote, start: offset.start, end: offset.end };
    setSelectedFinding((prev) => {
      if (
        prev &&
        prev.kind === 'ai' &&
        prev.item &&
        prev.item.quote === item.quote &&
        prev.item.start === item.start &&
        prev.item.end === item.end
      ) {
        return null;
      }
      return { item, kind: 'ai' };
    });
  }, []);

  const handleBriefChange = useCallback((key, value) => {
    setBriefEdits((prev) => ({ ...prev, [key]: value }));
  }, []);

  const markEdited = useCallback(() => {
    setEditedSinceResult(true);
  }, []);

  const handleLinkCreated = useCallback((fields) => {
    setClientAskedFields(Array.isArray(fields) ? [...fields] : []);
  }, []);

  const handleApplyClientAnswers = useCallback(async (allAnswers, askedFieldsFromLink) => {
    if (mergeInFlightRef.current) return { ok: false, ignored: true };
    if (!reviewedText) return { ok: false, error: 'Please review a request first.' };

    const myReviewId = requestIdRef.current;
    const currentResult = result;
    const textToMerge = reviewedText;
    const baseline = baselineReadiness;
    let askedFields = Array.isArray(askedFieldsFromLink) && askedFieldsFromLink.length > 0
      ? askedFieldsFromLink
      : clientAskedFields;
    if (!askedFields || askedFields.length === 0) {
      askedFields = buildLinkFields(currentResult?.checklist, currentResult?.questions);
    }
    if (!askedFields || askedFields.length === 0) {
      askedFields = (Array.isArray(allAnswers) ? allAnswers : []).map((answer) => answer?.field).filter(Boolean);
    }

    mergeInFlightRef.current = true;
    try {
      const mergedResponse = await merge(textToMerge, allAnswers);
      if (requestIdRef.current !== myReviewId) return { ok: false, stale: true };

      const mergedResult = keepPreviousAi(mergedResponse, currentResult);
      const change = readinessChange(baseline, mergedResponse.readiness);
      let confirmedClient = 0;
      let stillUnclear = 0;
      for (const field of askedFields) {
        const badge = clientBadgeInfo(mergedResponse.analysis, field);
        if (badge.client && badge.stillUnclear) stillUnclear += 1;
        else if (badge.client) confirmedClient += 1;
      }
      const bannerText = buildAppliedBanner({
        confirmedCount: confirmedClient,
        totalCount: askedFields.length,
        fromPct: change.from,
        toPct: change.to,
        unclearCount: stillUnclear,
      });

      setResult(mergedResult);
      setClientAnswers(Array.isArray(allAnswers) ? allAnswers : []);
      setClientAskedFields(askedFields);
      setAppliedBanner(bannerText);
      setEditedSinceResult(false);
      setBriefEdits({});
      setSelectedFinding(null);
      setAnnouncement(bannerText);
      return { ok: true };
    } catch (err) {
      if (requestIdRef.current !== myReviewId) return { ok: false, stale: true };
      return { ok: false, error: err && err.message ? err.message : 'Something went wrong. Please try again.' };
    } finally {
      mergeInFlightRef.current = false;
    }
  }, [result, reviewedText, baselineReadiness, clientAskedFields]);

  const handleClearClientAnswers = useCallback(() => {
    if (!originalResult) return;
    setResult(originalResult);
    setClientAnswers([]);
    setClientAskedFields([]);
    setAppliedBanner(null);
    setEditedSinceResult(false);
    setBriefEdits({});
    setSelectedFinding(null);
    setAnnouncement('Client answers cleared.');
  }, [originalResult]);

  const brief = result?.brief;
  const questions = result?.questions;
  const analysis = result?.analysis;
  const trustPanel = result?.trustPanel;
  const readiness = result?.readiness;
  const checklist = result?.checklist;
  const ai = result?.ai;
  const aiSuggestions = Array.isArray(ai?.suggestions) ? ai.suggestions : [];
  const showAiCard = Boolean((ai && (ai.used || (ai.status && ai.status !== 'off'))) || aiSuggestions.length > 0);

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

  const hasBriefEdits = Object.keys(briefEdits).length > 0;
  const effectiveChecklist = hasBriefEdits ? applyBriefEditsToChecklist(checklist, briefEdits) : checklist;
  const checklistItems = Array.isArray(effectiveChecklist) ? effectiveChecklist : [];
  const computedReadiness = hasBriefEdits ? computeReadinessFromChecklist(effectiveChecklist) : null;
  const confirmedCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Confirmed').length;
  const unclearCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Unclear').length;
  const missingCount = checklistItems.filter((c) => normalizeStatus(c.status) === 'Missing').length;

  const completeFields = computedReadiness ? computedReadiness.completeFields : (readiness?.completeFields ?? confirmedCount);
  const totalFields = computedReadiness ? computedReadiness.totalFields : (readiness?.totalFields ?? checklistItems.length);
  const percentage = computedReadiness
    ? computedReadiness.percentage
    : (readiness?.percentage ?? (totalFields ? Math.round((completeFields / totalFields) * 100) : 0));
  const remainingFields = computedReadiness ? computedReadiness.remainingFields : (readiness?.remainingFields ?? unclearCount + missingCount);
  const isReady = totalFields > 0 && remainingFields === 0;
  const isStaleReview = Boolean(hasReview && reviewedText !== null && requestText !== reviewedText);

  return (
    <div className="page">
      <div className="top-bar" />
      <header className="header">
        <h1>BriefReady</h1>
        <p className="tagline">Turn a client&apos;s project request into a trusted draft brief.</p>
      </header>

      <ul className="steps">
        <li><span className="step-num">1</span>Paste a client&apos;s request</li>
        <li><span className="step-num">2</span>Review what is confirmed, unclear and missing</li>
        <li><span className="step-num">3</span>Edit, copy, or send the open questions to your client.</li>
      </ul>

      <span className="visually-hidden" aria-live="polite">{announcement}</span>

      <RequestInput
        value={requestText}
        onChange={handleTextChange}
        onReview={handleReview}
        onExample={handleExample}
        loading={loading}
        error={error}
        examples={EXAMPLES}
        useAi={useAi}
        onUseAiChange={(checked) => setUseAi(Boolean(checked))}
      />

      {error && <p className="error" role="alert">{error}</p>}

      {loading && result == null ? (
        <div className="loading" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>{serverWaking ? 'The server may be waking up. This can take up to a minute.' : (loadingUseAi ? 'Reviewing with AI, this can take up to 15 seconds...' : 'Analyzing request…')}</p>
        </div>
      ) : (
        <>
          {hasReview && (
            <>
              {isStaleReview && (
                <div className="stale-banner" role="status" aria-live="polite">
                  <span>You edited the request text. Re-run the review to update the findings and brief.</span>
                  <button type="button" className="btn small" onClick={handleReview}>
                    Re-run review
                  </button>
                </div>
              )}
              {appliedBanner && (
                <p className="client-applied-banner" role="status" aria-live="polite">
                  {appliedBanner}
                </p>
              )}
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

              {result.language === 'hi' && <p className="language-note">Detected language: Hindi</p>}
              {result.language === 'mr' && <p className="language-note">Detected language: Marathi</p>}
              {result.language === 'mixed' && <p className="language-note">Detected language: Mixed or Roman script</p>}

              <div className="results fade-in">
                <div className="results-grid">
                  <section className="col original-wrap">
                    <OriginalPanel text={result.originalText} highlight={selectedFinding ? { start: selectedFinding.item.start, end: selectedFinding.item.end } : null} />
                  </section>
                  <section className="col">
                    <ReviewList
                      confirmed={analysis?.confirmed || []}
                      unclear={analysis?.unclear || []}
                      missing={analysis?.missing || []}
                      excluded={analysis?.excluded || []}
                      selected={selectedFinding}
                      onSelect={handleSelectFinding}
                    />
                    {showAiCard && (
                      <AiSuggestions
                        ai={ai}
                        originalText={result.originalText}
                        selected={selectedFinding}
                        onSelect={handleSelectAiSuggestion}
                      />
                    )}
                  </section>
                </div>

                <div className="fields-row">
                  <BriefEditor brief={resolvedBrief} checklist={checklist} analysis={analysis} onChange={handleBriefChange} onEdited={markEdited} />
                  <ChecklistPanel brief={resolvedBrief} analysis={analysis} checklist={effectiveChecklist} />
                </div>

                <QuestionsList questions={questions} onEdited={markEdited} />
                <ClientLink
                  key={reviewSeq}
                  checklist={effectiveChecklist}
                  questions={questions}
                  requestText={reviewedText || requestText}
                  storedAnswers={clientAnswers}
                  editedSinceResult={editedSinceResult}
                  hasClientAnswers={clientAnswers.length > 0}
                  onApplyReply={handleApplyClientAnswers}
                  onClearClientAnswers={handleClearClientAnswers}
                  onLinkCreated={handleLinkCreated}
                />
                {trustPanel && <TrustPanel trustPanel={trustPanel} verifiedQuotesList={result.verifiedQuotes} ai={ai} />}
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
