import React, { useState, useRef } from 'react';

export default function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const liveRef = useRef(null);

  const announce = (message) => {
    if (liveRef.current) {
      liveRef.current.textContent = message;
    }
  };

  const handleCopy = () => {
    const value = text == null ? '' : String(text);
    let promise;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      promise = navigator.clipboard.writeText(value);
    } else {
      promise = fallbackCopy(value);
    }
    promise
      .then(() => {
        setCopied(true);
        announce('Copied');
        setTimeout(() => {
          setCopied(false);
          announce('');
        }, 1500);
      })
      .catch(() => {
        announce('Copy failed');
      });
  };

  return (
    <>
      <button className="btn small" onClick={handleCopy} aria-label={label}>
        {copied ? 'Copied!' : label}
      </button>
      {copied && <span className="copy-toast" aria-hidden="true">Copied</span>}
      <span ref={liveRef} className="sr-only" aria-live="polite"></span>
    </>
  );
}

function fallbackCopy(value) {
  return new Promise((resolve, reject) => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) resolve();
      else reject(new Error('execCommand copy failed'));
    } catch (err) {
      reject(err);
    }
  });
}
