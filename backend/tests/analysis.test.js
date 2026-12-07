const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeText } = require('../services/textAnalyzer');
const { verifyQuote } = require('../services/quoteVerifier');

const requests = [
  'I need a bakery website with an online order form. Make it look nice and deliver it before Diwali. I\'ll send the photos.',
  'I need a bakery website with an online order form. Make it modern and deliver it ASAP.',
  'Build a website for my photography business with a gallery.',
  'Create a mobile application with login and notifications.',
  'I need a logo for my new coffee shop.',
  'Please make a website for my restaurant.',
  'Build an e-commerce website with payment and search.',
  'Create a simple portfolio website for an architect.',
  'We need a dashboard with registration and user accounts.',
  'Please build a booking application for a clinic.',
  'Make a landing page for our product by 20/12/2026.',
  'I need a website with 5 pages and a $2000 budget.',
  'Create an app for students with a payment checkout.',
  'Design a clean logo and provide three revision rounds.',
  'Mujhe ek simple website chahiye for my bakery, jaldi bana do.',
  'Ek sundar mobile app chahiye with login.',
  'Achha sa portfolio website banana hai, soon please.',
  'Need modern software for inventory management with a dashboard.',
  'We need an online store with an online ordering system and payment.',
  'Build a professional website; I will provide the content and references.',
  'The developer will write the content for a restaurant site.',
  'Make a website before Christmas 2026 for 12 products.',
  'Please create a mobile application for our customers by 15 January 2027.',
  'Need a basic contact form and notifications for a business website.',
  'Create a website for my bakery with photos, copy, online order form, and 8 pages. The budget is INR 50,000; deliver by 10/01/2027. I will provide images and content. Audience is local customers. Include 2 revision rounds. Success means customers can place orders and receive confirmation.'
];

test('analyzes at least 25 varied client requests and every verified quote is an original substring', () => {
  assert.equal(requests.length, 25);
  for (const request of requests) {
    const response = analyzeText(request);
    assert.equal(response.success, true);
    for (const finding of [...response.analysis.confirmed, ...response.analysis.unclear]) {
      assert.ok(finding.verified, `${request}: displayed finding wasn't verified`);
      assert.equal(request.slice(finding.start, finding.end), finding.quote);
    }
    for (const quote of response.verifiedQuotes) {
      assert.equal(request.slice(quote.start, quote.end), quote.quote);
    }
  }
});

test('quote verification accepts case and whitespace differences but returns original offsets', () => {
  const result = verifyQuote('We need a BAKERY   website.', 'bakery website');
  assert.equal(result.verified, true);
  assert.equal(result.quote, 'BAKERY   website');
  assert.equal(result.start, 10);
  assert.equal(result.end, 26);
});

test('rejects invented quotes', () => {
  const result = verifyQuote('I need a bakery website.', 'five-page bakery website');
  assert.equal(result.verified, false);
});

test('extracts concrete requirements, separates image and copy responsibility, and keeps relative deadlines unclear', () => {
  const request = 'Build a website for my bakery. It should have online ordering, a shopping cart, and UPI payments. I will provide the photos but your team will write the page content. Make the design beautiful and modern; launch ASAP. Budget INR 50,000 for 5 pages, deliver before Diwali. Target customers are local families. Include 2 revision rounds and acceptance criteria: checkout works.';
  const result = analyzeText(request);
  const confirmedText = result.analysis.confirmed.map((item) => item.text).join(' | ').toLowerCase();
  const unclearQuotes = result.analysis.unclear.map((item) => item.quote.toLowerCase());
  assert.match(confirmedText, /online ordering/);
  assert.match(confirmedText, /shopping cart/);
  assert.match(confirmedText, /upi payments/);
  assert.match(confirmedText, /50,000/);
  assert.match(confirmedText, /5 pages/);
  assert.ok(result.analysis.confirmed.some((item) => item.category === 'responsibility_images'));
  assert.ok(result.analysis.confirmed.some((item) => item.category === 'responsibility_content'));
  assert.ok(unclearQuotes.includes('asap'));
  assert.ok(unclearQuotes.includes('before diwali'));
  assert.deepEqual(result.brief.contentResponsibility, 'your team will write the page content');
  assert.equal(result.brief.numberOfPages, '5 pages');
  assert.equal(result.brief.budget, 'INR 50,000');
  for (const item of [...result.analysis.confirmed, ...result.analysis.unclear]) {
    assert.equal(request.slice(item.start, item.end), item.quote);
  }
});

const canLoadServerDependencies = ['express', 'cors', 'helmet', 'express-rate-limit', 'dotenv'].every((name) => {
  try { require.resolve(name); return true; } catch { return false; }
});

test('empty and oversized requests are rejected by the analyzer/controller boundary', { skip: !canLoadServerDependencies }, () => {
  const app = require('../server');
  const server = app.listen(0);
  return new Promise((resolve, reject) => {
    server.once('listening', async () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      try {
        const empty = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: '  ' }) });
        assert.equal(empty.status, 400);
        const huge = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: 'x'.repeat(12001) }) });
        assert.equal(huge.status, 413);
        const analyzed = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: 'Build a bakery website with online ordering.' }) });
        assert.equal(analyzed.status, 200);
        const saved = await analyzed.json();
        assert.ok(saved.analysisId);
        const history = await fetch(`${base}/api/history`);
        const historyData = await history.json();
        assert.ok(historyData.items.some((item) => item.id === saved.analysisId));
        const restored = await fetch(`${base}/api/history/${saved.analysisId}`);
        assert.equal((await restored.json()).originalText, 'Build a bakery website with online ordering.');
        const removed = await fetch(`${base}/api/history/${saved.analysisId}`, { method: 'DELETE' });
        assert.equal(removed.status, 200);
        resolve();
      } catch (error) { reject(error); }
      finally { server.close(); }
    });
  });
});
