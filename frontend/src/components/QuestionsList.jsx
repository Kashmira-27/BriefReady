import React, { useState, useCallback, useEffect } from 'react';
import CopyButton from './CopyButton';

export default function QuestionsList({ questions }) {
  const [edits, setEdits] = useState({});

  useEffect(() => {
    setEdits({});
  }, [questions]);

  if (!questions || questions.length === 0) return null;

  const questionText = (index) => {
    if (edits[index] !== undefined) return edits[index];
    return questions[index] ? questions[index].question : '';
  };

  const allText = questions
    .map((item, i) => `${i + 1}. ${questionText(i)}`)
    .join('\n');

  const handleChange = useCallback(
    (index, value) => {
      setEdits((prev) => ({ ...prev, [index]: value }));
    },
    []
  );

  return (
    <section className="panel questions">
      <div className="copy-header">
        <h2>Questions for the client</h2>
        <CopyButton text={allText} label="Copy all questions" />
      </div>
      {questions.map((item, i) => (
        <div className="item" key={i}>
          <span className="qnum">Question {i + 1}</span>
          <textarea
            className="question-text"
            id={`question-${i}`}
            value={questionText(i)}
            onChange={(e) => handleChange(i, e.target.value)}
            rows={2}
            spellCheck="false"
            aria-label={`Question ${i + 1}: ${questionText(i)}`}
          />
          <CopyButton text={questionText(i)} label={`Copy question ${i + 1}`} />
        </div>
      ))}
    </section>
  );
}
