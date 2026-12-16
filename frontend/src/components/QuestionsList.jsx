import React, { useState, useCallback, useEffect } from 'react';
import CopyButton from './CopyButton';
import { splitQuestions } from '../lib/aiView.js';

export default function QuestionsList({ questions, onEdited }) {
  const [edits, setEdits] = useState({});

  useEffect(() => {
    setEdits({});
  }, [questions]);

  const handleChange = useCallback(
    (key, value) => {
      setEdits((prev) => ({ ...prev, [key]: value }));
      if (typeof onEdited === 'function') onEdited();
      return value;
    },
    [onEdited]
  );

  const { ruleQuestions, aiQuestions } = splitQuestions(questions);

  if ((!ruleQuestions || ruleQuestions.length === 0) && (!aiQuestions || aiQuestions.length === 0)) {
    return null;
  }

  const ruleText = (index) => {
    const key = `rule-${index}`;
    if (edits[key] !== undefined) return edits[key];
    return ruleQuestions[index]?.question || '';
  };

  const aiText = (index) => {
    const key = `ai-${index}`;
    if (edits[key] !== undefined) return edits[key];
    return aiQuestions[index]?.question || '';
  };

  const allRuleText = ruleQuestions
    .map((item, i) => `${i + 1}. ${ruleText(i)}`)
    .join('\n');

  const allAiText = aiQuestions
    .map((item, i) => `${i + 1}. ${aiText(i)}`)
    .join('\n');

  return (
    <section className="panel questions">
      <div className="copy-header">
        <h2>Questions for the client</h2>
        <CopyButton text={allRuleText} label="Copy all questions" />
      </div>
      {ruleQuestions.map((item, i) => (
        <div className="item" key={`rule-${i}`}>
          <span className="qnum">Question {i + 1}</span>
          <textarea
            className="question-text"
            id={`question-${i}`}
            value={ruleText(i)}
            onChange={(e) => handleChange(`rule-${i}`, e.target.value)}
            rows={2}
            spellCheck="false"
            aria-label={`Question ${i + 1}: ${ruleText(i)}`}
          />
          <CopyButton text={ruleText(i)} label={`Copy question ${i + 1}`} />
        </div>
      ))}
      {aiQuestions.length > 0 && (
        <div className="ai-questions">
          <div className="copy-header ai-questions-header">
            <h3>Suggested by AI, check before sending</h3>
            <span className="finding-pill ai-badge">AI</span>
            <CopyButton text={allAiText} label="Copy AI questions" />
          </div>
          {aiQuestions.map((item, i) => (
            <div className="item" key={`ai-${i}`}>
              <span className="finding-pill ai-badge">AI</span>
              <textarea
                className="question-text"
                id={`question-ai-${i}`}
                value={aiText(i)}
                onChange={(e) => handleChange(`ai-${i}`, e.target.value)}
                rows={2}
                spellCheck="false"
                aria-label={`AI question ${i + 1}: ${aiText(i)}`}
              />
              <CopyButton text={aiText(i)} label={`Copy AI question ${i + 1}`} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
