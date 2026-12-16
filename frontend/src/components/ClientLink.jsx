import React, { useRef, useState } from 'react';
import CopyButton from './CopyButton';
import { encodeLink, decodeReply } from '../lib/replyLink.js';
import {
  detectRequestType,
  detectCurrency,
  buildLinkFields,
  combineAnswers,
  answersMatchChecklist,
  fieldLabel,
} from '../lib/clientFlow.js';

export default function ClientLink({
  checklist,
  questions,
  requestText = '',
  storedAnswers = [],
  editedSinceResult = false,
  hasClientAnswers = false,
  onApplyReply,
  onClearClientAnswers,
  onLinkCreated,
}) {
  const [linkUrl, setLinkUrl] = useState('');
  const [createdFields, setCreatedFields] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [linkError, setLinkError] = useState('');
  const [codeBox, setCodeBox] = useState('');
  const [applyMessage, setApplyMessage] = useState('');
  const [applying, setApplying] = useState(false);
  const [confirmingEdits, setConfirmingEdits] = useState(false);
  const [pendingAnswers, setPendingAnswers] = useState(null);
  const inFlightRef = useRef(false);

  const fields = buildLinkFields(checklist, questions);

  if (fields.length === 0) return null;

  const labelForField = (field) => fieldLabel(checklist, field);

  const handleCreateLink = () => {
    setLinkError('');
    try {
      const detectedCurrency = detectCurrency(requestText);
      const linkSpec = { type: detectRequestType(checklist), fields };
      if (detectedCurrency) linkSpec.currency = detectedCurrency;
      const hash = encodeLink(linkSpec);
      const url = window.location.origin + window.location.pathname + hash;
      setLinkUrl(url);
      setCreatedFields(fields);
      setMessageText(
        `Hi! To get your project started I have a few quick questions. Please open this link, answer what you can, and send me back the code it gives you: ${url}`
      );
      if (typeof onLinkCreated === 'function') onLinkCreated(fields);
    } catch {
      setLinkUrl('');
      setCreatedFields([]);
      setMessageText('');
      setLinkError('We could not create the link. Please try again.');
    }
  };

  const doApply = async (allAnswers) => {
    if (inFlightRef.current) return;
    if (typeof onApplyReply !== 'function') return;
    inFlightRef.current = true;
    setApplying(true);
    setApplyMessage('');
    try {
      const outcome = await onApplyReply(allAnswers, createdFields);
      if (outcome && outcome.ok) {
        setCodeBox('');
        setConfirmingEdits(false);
        setPendingAnswers(null);
      } else if (outcome && outcome.error) {
        setApplyMessage(outcome.error);
      }
    } catch (err) {
      setApplyMessage(err && err.message ? err.message : 'Something went wrong. Please try again.');
    } finally {
      inFlightRef.current = false;
      setApplying(false);
    }
  };

  const handleApplyReply = () => {
    if (inFlightRef.current) return;
    setApplyMessage('');
    setConfirmingEdits(false);
    setPendingAnswers(null);

    const decoded = decodeReply(codeBox);
    if (!decoded.ok) {
      setApplyMessage('That code is not valid. Please ask the client to create it again.');
      return;
    }
    const match = answersMatchChecklist(decoded.answers, checklist);
    if (!match.ok) {
      setApplyMessage('This reply does not match the current review. Please create a new link from this review.');
      return;
    }

    const allAnswers = combineAnswers(storedAnswers, decoded.answers);
    if (editedSinceResult) {
      setPendingAnswers(allAnswers);
      setConfirmingEdits(true);
      return;
    }
    void doApply(allAnswers);
  };

  const handleContinueApplying = () => {
    if (pendingAnswers) void doApply(pendingAnswers);
  };

  const handleCancelApplying = () => {
    setConfirmingEdits(false);
    setPendingAnswers(null);
  };

  return (
    <>
      <p className="client-flow-guide">1 Create a link, 2 Send it to your client, 3 Paste their code here.</p>
      <section className="panel client-link-card">
        <h2>Ask the client</h2>
        <p className="note">Create a link with the open questions. The client answers in plain language and sends you a short code.</p>

        <button type="button" className="btn primary" onClick={handleCreateLink}>
          Create client link
        </button>

        {linkError && (
          <p className="client-link-error" role="alert">
            {linkError}
          </p>
        )}

        {linkUrl && (
          <div className="client-link-created">
            <label className="field-label" htmlFor="client-link-url">
              Client link
            </label>
            <div className="client-link-url-row">
              <input
                id="client-link-url"
                className="client-link-input"
                type="text"
                readOnly
                value={linkUrl}
                onClick={(e) => e.target.select()}
              />
              <div className="client-link-actions">
                <CopyButton text={linkUrl} label="Copy link" />
                <a
                  className="btn small client-link-open"
                  href={linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open the client page in a new tab
                </a>
              </div>
            </div>
            <p className="client-link-fields">
              {`Questions in the link: ${createdFields.map(labelForField).join(', ')}`}
            </p>
            <label className="field-label" htmlFor="client-link-message">
              Message to send
            </label>
            <textarea
              id="client-link-message"
              className="client-link-message"
              rows="4"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
            />
            <CopyButton text={messageText} label="Copy message" />
          </div>
        )}

        <div className="client-link-apply">
          <label className="field-label" htmlFor="client-reply-code">
            Paste the client&apos;s reply code
          </label>
          <textarea
            id="client-reply-code"
            className="client-link-code"
            rows="4"
            value={codeBox}
            onChange={(e) => {
              setCodeBox(e.target.value);
              setApplyMessage('');
              setConfirmingEdits(false);
              setPendingAnswers(null);
            }}
            spellCheck="false"
          />
          <button
            type="button"
            className="btn primary"
            disabled={applying || !codeBox.trim()}
            onClick={handleApplyReply}
          >
            {applying ? 'Applying...' : 'Apply reply'}
          </button>
          <p className="note">The code only contains the client&apos;s answers.</p>
          <p className="note">If you refresh this page the review is cleared. Paste the same request again, review it, then paste the code.</p>
          {applyMessage && (
            <p className="client-link-error" role="alert">
              {applyMessage}
            </p>
          )}
          {hasClientAnswers && typeof onClearClientAnswers === 'function' && (
            <button type="button" className="btn small" onClick={onClearClientAnswers}>
              Clear client answers
            </button>
          )}
        </div>

        {confirmingEdits && (
          <div className="client-link-confirm" role="alertdialog" aria-label="Confirm applying the reply">
            <p>Applying the reply will replace your edits to the brief and questions. Continue?</p>
            <div className="client-link-confirm-actions">
              <button type="button" className="btn primary" onClick={handleContinueApplying} disabled={applying}>
                Continue
              </button>
              <button type="button" className="btn small" onClick={handleCancelApplying} disabled={applying}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
