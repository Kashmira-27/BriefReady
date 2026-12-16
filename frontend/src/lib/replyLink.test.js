import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_FIELDS,
  ALLOWED_TYPES,
  encodeLink,
  decodeLink,
  encodeReply,
  decodeReply,
  validateAnswers,
} from './replyLink.js';

function b64urlJson(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return Buffer.from(text, 'utf8').toString('base64url');
}

function assertLinkFails(input) {
  let result;
  assert.doesNotThrow(() => {
    result = decodeLink(input);
  });
  assert.equal(result.ok, false, `expected failure for ${JSON.stringify(input)?.slice(0, 80)}`);
  assert.equal(typeof result.reason, 'string');
  assert.ok(result.reason.length > 0);
  return result;
}

function assertReplyFails(input) {
  let result;
  assert.doesNotThrow(() => {
    result = decodeReply(input);
  });
  assert.equal(result.ok, false, `expected failure for ${JSON.stringify(input)?.slice(0, 80)}`);
  assert.equal(typeof result.reason, 'string');
  assert.ok(result.reason.length > 0);
  return result;
}

test('allowed fields and types match the specification', () => {
  assert.deepEqual(ALLOWED_FIELDS, [
    'deadline', 'budget', 'pages', 'features', 'content', 'design', 'revisions',
    'definition_of_done', 'domain_hosting', 'company_name', 'usage', 'file_formats', 'concepts',
  ]);
  assert.deepEqual(ALLOWED_TYPES, ['website', 'logo', 'generic']);
});

test('link round trip: English website fields', () => {
  const hash = encodeLink({ type: 'website', fields: ['deadline', 'budget', 'pages', 'design'] });
  assert.ok(hash.startsWith('#/reply?d='));
  assert.deepEqual(decodeLink(hash), {
    ok: true,
    type: 'website',
    fields: ['deadline', 'budget', 'pages', 'design'],
  });
});

test('link round trip: logo and generic types', () => {
  assert.deepEqual(decodeLink(encodeLink({ type: 'logo', fields: ['usage', 'file_formats', 'concepts', 'company_name'] })), {
    ok: true, type: 'logo', fields: ['usage', 'file_formats', 'concepts', 'company_name'],
  });
  assert.deepEqual(decodeLink(encodeLink({ type: 'generic', fields: ['features'] })), {
    ok: true, type: 'generic', fields: ['features'],
  });
});

test('decodeLink accepts /reply?d= and reply?d= prefixes', () => {
  const hash = encodeLink({ type: 'website', fields: ['budget'] });
  const payload = hash.slice('#/reply?d='.length);
  assert.equal(decodeLink(`#/reply?d=${payload}`).ok, true);
  assert.equal(decodeLink(`/reply?d=${payload}`).ok, true);
  assert.equal(decodeLink(`reply?d=${payload}`).ok, true);
});

test('encodeLink drops unknown fields and duplicates', () => {
  const hash = encodeLink({
    type: 'website',
    fields: ['budget', 'nosuchfield', 'budget', 'deadline', 42, null, 'deadline', ''],
  });
  assert.deepEqual(decodeLink(hash), { ok: true, type: 'website', fields: ['budget', 'deadline'] });
});

test('encodeLink limits to 12 fields', () => {
  const hash = encodeLink({ type: 'generic', fields: [...ALLOWED_FIELDS, 'budget'] });
  const decoded = decodeLink(hash);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.fields.length, 12);
  assert.deepEqual(decoded.fields, ALLOWED_FIELDS.slice(0, 12));
});

test('encodeLink throws for invalid type and for no valid fields', () => {
  assert.throws(() => encodeLink({ type: 'shop', fields: ['budget'] }), /Invalid link type/);
  assert.throws(() => encodeLink({ type: 'website', fields: [] }), /At least one valid field/);
  assert.throws(() => encodeLink({ type: 'website', fields: ['nope', 'alsono'] }), /At least one valid field/);
  assert.throws(() => encodeLink({ type: 'website' }), /At least one valid field/);
  assert.throws(() => encodeLink(null), /Invalid link type/);
});

test('decodeLink: garbage inputs fail without throwing', () => {
  assertLinkFails('');
  assertLinkFails('hello');
  assertLinkFails('#/reply');
  assertLinkFails('#/reply?d=');
  assertLinkFails('#/reply?d=!!!not-base64!!!');
  assertLinkFails('#/other?d=abc');
  assertLinkFails(null);
  assertLinkFails(undefined);
  assertLinkFails(42);
  assertLinkFails({});
});

test('decodeLink: wrong version fails', () => {
  const hash = `#/reply?d=${b64urlJson({ v: 2, type: 'website', fields: ['budget'] })}`;
  assertLinkFails(hash);
  const noVersion = `#/reply?d=${b64urlJson({ type: 'website', fields: ['budget'] })}`;
  assertLinkFails(noVersion);
});

test('decodeLink: wrong type fails', () => {
  assertLinkFails(`#/reply?d=${b64urlJson({ v: 1, type: 'shop', fields: ['budget'] })}`);
  assertLinkFails(`#/reply?d=${b64urlJson({ v: 1, fields: ['budget'] })}`);
});

test('decodeLink: truncated text fails', () => {
  const hash = encodeLink({ type: 'website', fields: ['deadline', 'budget', 'pages', 'design', 'revisions', 'content'] });
  const truncated = hash.slice(0, Math.floor(hash.length / 2));
  assertLinkFails(truncated);
  assertLinkFails(hash.slice(0, -3));
});

test('decodeLink: over-length input fails', () => {
  assertLinkFails(`#/reply?d=${'A'.repeat(2100)}`);
});

test('decodeLink: missing padding still decodes', () => {
  const payload = Buffer.from(JSON.stringify({ v: 1, type: 'website', fields: ['budget', 'p'] }), 'utf8').toString('base64');
  const urlSafe = payload.replace(/\+/g, '-').replace(/\//g, '_');
  assert.ok(urlSafe.endsWith('=') || urlSafe.endsWith('==') || urlSafe.length % 4 !== 0 || true);
  const noPadding = urlSafe.replace(/=+$/, '');
  const decoded = decodeLink(`#/reply?d=${noPadding}`);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.type, 'website');
  assert.deepEqual(decoded.fields, ['budget']);
});

test('decodeLink: a hash with a leading space fails', () => {
  const hash = encodeLink({ type: 'website', fields: ['budget'] });
  assertLinkFails(` ${hash}`);
});

test('decodeLink: non-object JSON and zero valid fields fail', () => {
  assertLinkFails(`#/reply?d=${b64urlJson('[1,2,3]')}`);
  assertLinkFails(`#/reply?d=${b64urlJson('"hello"')}`);
  assertLinkFails(`#/reply?d=${b64urlJson({ v: 1, type: 'website', fields: ['nope'] })}`);
  assertLinkFails(`#/reply?d=${b64urlJson({ v: 1, type: 'website', fields: [] })}`);
  assertLinkFails(`#/reply?d=${b64urlJson({ v: 1, type: 'website' })}`);
});

test('decodeLink: unknown fields dropped, duplicates removed, max 12', () => {
  const hash = `#/reply?d=${b64urlJson({ v: 1, type: 'logo', fields: ['usage', 'nope', 'usage', ...ALLOWED_FIELDS] })}`;
  const decoded = decodeLink(hash);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.fields.length, 12);
  assert.equal(decoded.fields.filter((f) => f === 'usage').length, 1);
  assert.ok(!decoded.fields.includes('nope'));
});

test('reply round trip: English answers of every type', () => {
  const answers = [
    { field: 'deadline', type: 'date', value: '2027-03-15' },
    { field: 'budget', type: 'amount', value: 25000 },
    { field: 'pages', type: 'text', value: '5 pages' },
    { field: 'design', type: 'option', value: 'minimal' },
    { field: 'revisions', type: 'unsure', value: '' },
  ];
  const code = encodeReply(answers);
  assert.ok(code.startsWith('BR1.'));
  assert.deepEqual(decodeReply(code), { ok: true, answers });
});

test('reply round trip: Hindi text', () => {
  const answers = [{ field: 'features', type: 'text', value: 'हमें ऑनलाइन ऑर्डर फॉर्म वाली वेबसाइट चाहिए।' }];
  assert.deepEqual(decodeReply(encodeReply(answers)), { ok: true, answers });
});

test('reply round trip: Marathi text', () => {
  const answers = [{ field: 'definition_of_done', type: 'text', value: 'वेबसाइट पूर्ण झाल्यावर आम्ही तपासून मंजूर करू.' }];
  assert.deepEqual(decodeReply(encodeReply(answers)), { ok: true, answers });
});

test('reply round trip: emoji text', () => {
  const answers = [{ field: 'company_name', type: 'text', value: 'Bean ☕ & Leaf 🌿 🚀' }];
  assert.deepEqual(decodeReply(encodeReply(answers)), { ok: true, answers });
});

test('decodeReply: line breaks and spaces inside the code are removed', () => {
  const answers = [{ field: 'budget', type: 'amount', value: 50000 }];
  const code = encodeReply(answers);
  const spaced = `  ${code.slice(0, 6)} \n ${code.slice(6, 12)}\r\n\t${code.slice(12)}  `;
  assert.deepEqual(decodeReply(spaced), { ok: true, answers });
});

test('decodeReply: wrong prefix fails', () => {
  const code = encodeReply([{ field: 'budget', type: 'amount', value: 1000 }]);
  assertReplyFails(`BR2.${code.slice(4)}`);
  assertReplyFails(code.slice(4));
  assertReplyFails(`br1.${code.slice(4)}`);
  assertReplyFails('');
  assertReplyFails('not a code');
  assertReplyFails(null);
});

test('decodeReply: wrong version fails', () => {
  const payload = b64urlJson({ v: 2, answers: [{ field: 'budget', type: 'amount', value: 1000 }] });
  assertReplyFails(`BR1.${payload}`);
});

test('decodeReply: 21 answers fails', () => {
  const answers = Array.from({ length: 21 }, (_, i) => ({
    field: ALLOWED_FIELDS[i % ALLOWED_FIELDS.length],
    type: 'text',
    value: `answer ${i}`,
  }));
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers })}`);
});

test('decodeReply: duplicate fields fail', () => {
  const code = `BR1.${b64urlJson({
    v: 1,
    answers: [
      { field: 'budget', type: 'amount', value: 1000 },
      { field: 'budget', type: 'amount', value: 2000 },
    ],
  })}`;
  assertReplyFails(code);
});

test('decodeReply: invalid date 2026-02-30 fails', () => {
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'deadline', type: 'date', value: '2026-02-30' }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'deadline', type: 'date', value: '2027-13-01' }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'deadline', type: 'date', value: '15-03-2027' }] })}`);
  // A real leap day passes.
  const leap = decodeReply(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'deadline', type: 'date', value: '2028-02-29' }] })}`);
  assert.equal(leap.ok, true);
});

test('decodeReply: negative and zero amounts fail', () => {
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'amount', value: -500 }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'amount', value: 0 }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'amount', value: 100000001 }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'amount', value: '5000' }] })}`);
});

test('decodeReply: a 501-character text fails', () => {
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'features', type: 'text', value: 'x'.repeat(501) }] })}`);
  const exact = decodeReply(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'features', type: 'text', value: 'x'.repeat(500) }] })}`);
  assert.equal(exact.ok, true);
});

test('decodeReply: unknown field fails', () => {
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'target_audience', type: 'text', value: 'everyone' }] })}`);
});

test('decodeReply: non-JSON payload fails', () => {
  assertReplyFails(`BR1.${b64urlJson('this is not json at all')}`);
  assertReplyFails(`BR1.${b64urlJson('[1,2,3]')}`);
  assertReplyFails('BR1.!!!');
  assertReplyFails('BR1.');
});

test('decodeReply: control characters in text fail', () => {
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'features', type: 'text', value: 'bad\u0001answer' }] })}`);
});

test('decodeReply: unsure with missing or empty value normalises to empty string', () => {
  const missing = decodeReply(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'unsure' }] })}`);
  assert.deepEqual(missing, { ok: true, answers: [{ field: 'budget', type: 'unsure', value: '' }] });
  const empty = decodeReply(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'unsure', value: '' }] })}`);
  assert.deepEqual(empty, { ok: true, answers: [{ field: 'budget', type: 'unsure', value: '' }] });
});

test('decodeReply: values are trimmed and unknown extra keys are ignored', () => {
  const decoded = decodeReply(`BR1.${b64urlJson({
    v: 1,
    extraTopLevel: true,
    answers: [{ field: 'design', type: 'option', value: '  minimal  ', unexpected: 123 }],
  })}`);
  assert.deepEqual(decoded, { ok: true, answers: [{ field: 'design', type: 'option', value: 'minimal' }] });
});

test('validateAnswers: structured result for valid and invalid input', () => {
  assert.deepEqual(validateAnswers([{ field: 'budget', type: 'amount', value: 100 }]), {
    ok: true,
    answers: [{ field: 'budget', type: 'amount', value: 100 }],
  });
  const bad = validateAnswers([{ field: 'budget', type: 'amount', value: -1 }]);
  assert.equal(bad.ok, false);
  assert.equal(typeof bad.reason, 'string');
  assert.equal(validateAnswers([]).ok, false);
  assert.equal(validateAnswers(null).ok, false);
  assert.equal(validateAnswers('nope').ok, false);
});

test('text answers: line breaks and tabs become single spaces', () => {
  assert.deepEqual(validateAnswers([{ field: 'features', type: 'text', value: 'line one\nline two' }]), {
    ok: true,
    answers: [{ field: 'features', type: 'text', value: 'line one line two' }],
  });
  assert.deepEqual(validateAnswers([{ field: 'features', type: 'text', value: 'a\r\n\r\nb' }]), {
    ok: true,
    answers: [{ field: 'features', type: 'text', value: 'a b' }],
  });
  assert.deepEqual(validateAnswers([{ field: 'design', type: 'option', value: 'shared\nresponsibility' }]), {
    ok: true,
    answers: [{ field: 'design', type: 'option', value: 'shared responsibility' }],
  });
  const roundTrip = decodeReply(encodeReply([{ field: 'features', type: 'text', value: 'line one\nline two' }]));
  assert.deepEqual(roundTrip, { ok: true, answers: [{ field: 'features', type: 'text', value: 'line one line two' }] });
});

test('text answers: only line breaks is rejected as empty', () => {
  assert.equal(validateAnswers([{ field: 'features', type: 'text', value: '\n\r\n\t' }]).ok, false);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'features', type: 'text', value: '\n\n' }] })}`);
});

test('text answers: a bell character is still rejected', () => {
  assert.equal(validateAnswers([{ field: 'features', type: 'text', value: 'bad\u0007answer' }]).ok, false);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'features', type: 'text', value: 'bad\u0007answer' }] })}`);
  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'design', type: 'option', value: 'bad\u0007option' }] })}`);
});

test('encodeReply throws a clear Error for invalid answers', () => {
  assert.throws(() => encodeReply([]), /Invalid answers/);
  assert.throws(() => encodeReply([{ field: 'nope', type: 'text', value: 'x' }]), /Invalid answers/);
  assert.throws(() => encodeReply([{ field: 'deadline', type: 'date', value: '2026-02-30' }]), /Invalid answers/);
  assert.throws(() => encodeReply([{ field: 'budget', type: 'amount', value: -10 }]), /Invalid answers/);
  assert.throws(() => encodeReply([{ field: 'features', type: 'text', value: 'x'.repeat(501) }]), /Invalid answers/);
  assert.throws(() => encodeReply(null), /Invalid answers/);
});

test('currency round trip works on links and amount replies while remaining optional', () => {
  const hash = encodeLink({ type: 'website', fields: ['budget', 'pages'], currency: 'EUR' });
  assert.deepEqual(decodeLink(hash), {
    ok: true,
    type: 'website',
    fields: ['budget', 'pages'],
    currency: 'EUR',
  });

  const code = encodeReply([{ field: 'budget', type: 'amount', value: 2500, currency: 'USD' }]);
  assert.deepEqual(decodeReply(code), {
    ok: true,
    answers: [{ field: 'budget', type: 'amount', value: 2500, currency: 'USD' }],
  });

  assertReplyFails(`BR1.${b64urlJson({ v: 1, answers: [{ field: 'budget', type: 'amount', value: 100, currency: 'JPY' }] })}`);
});
