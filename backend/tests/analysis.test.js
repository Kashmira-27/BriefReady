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
    assert.ok(!response.analysisId, 'response must not contain analysisId');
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
  assert.ok(result.analysis.confirmed.some((item) => item.category === 'content'));
  assert.ok(result.analysis.confirmed.some((item) => item.category === 'content'));
  assert.ok(unclearQuotes.includes('asap'));
  assert.ok(unclearQuotes.includes('before diwali'));
  assert.equal(result.brief.contentResponsibility, 'your team will write the page content; I will provide the photos');
  assert.equal(result.brief.numberOfPages, '5 pages');
  assert.equal(result.brief.budget, 'INR 50,000');
  for (const item of [...result.analysis.confirmed, ...result.analysis.unclear]) {
    assert.equal(request.slice(item.start, item.end), item.quote);
  }
});

// ---- S1-S5 expected results ----

const S1 = "I need a website for my bakery with an online order form. Make it look nice, and I need it before Diwali. I'll send the photos.";
const S2 = "I want a logo for my startup. Something modern and simple, need it ASAP.";
const S3 = "Mujhe apni dukaan ke liye ek simple website chahiye, jaldi chahiye.";
const S4 = "Please build a 5-page website for my yoga studio by 15 March. I will provide the text and photos.";
const S5 = "Build a modern website quickly."

function checkQuotes(request, findings) {
  for (const item of [...findings.confirmed, ...findings.unclear]) {
    assert.equal(request.slice(item.start, item.end), item.quote, `quote mismatch: ${item.quote}`);
  }
}

test('S1 bakery website: confirmed, unclear, missing match expected results', () => {
  const result = analyzeText(S1);
  checkQuotes(S1, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  const unclear = result.analysis.unclear.map((i) => i.text);
  assert.ok(confirmed.includes('website for my bakery'));
  assert.ok(confirmed.includes('online order form'));
  assert.ok(confirmed.includes("I'll send the photos"));
  assert.ok(unclear.includes('nice'));
  assert.ok(unclear.some((i) => i.startsWith('Deadline needs an exact date')));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.deliverable.status, 'CONFIRMED');
  assert.equal(checklistByKey.features.status, 'CONFIRMED');
  assert.equal(checklistByKey.content.status, 'CONFIRMED');
  assert.equal(checklistByKey.design.status, 'UNCLEAR');
  assert.equal(checklistByKey.deadline.status, 'UNCLEAR');
  assert.equal(checklistByKey.pages.status, 'MISSING');
  assert.equal(checklistByKey.domain_hosting.status, 'MISSING');
  assert.equal(checklistByKey.budget.status, 'MISSING');
  assert.equal(checklistByKey.revisions.status, 'MISSING');
  assert.equal(checklistByKey.definition_of_done.status, 'MISSING');
  const qFields = result.questions.map((q) => q.field);
  assert.ok(qFields.includes('deadline'));
  assert.ok(qFields.includes('budget'));
  assert.ok(qFields.includes('pages'));
  assert.ok(qFields.includes('features'));
  assert.ok(qFields.includes('design'));
  assert.equal(result.questions.length, 5);
});

test('S2 startup logo: no pages or payment questions', () => {
  const result = analyzeText(S2);
  checkQuotes(S2, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  assert.ok(confirmed.includes('logo for my startup'));
  const qFields = result.questions.map((q) => q.field);
  assert.ok(qFields.includes('deadline'));
  assert.ok(qFields.includes('budget'));
  assert.ok(qFields.includes('usage'));
  assert.ok(qFields.includes('company_name'));
  assert.ok(qFields.includes('design'));
  assert.ok(!qFields.includes('pages'));
  const qText = result.questions.map((q) => q.question).join(' | ');
  assert.ok(!qText.toLowerCase().includes('page'));
  assert.ok(!qText.toLowerCase().includes('payment'));
});

test('S3 Hinglish: website for a shop', () => {
  const result = analyzeText(S3);
  checkQuotes(S3, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  assert.ok(confirmed.includes('website for a shop'));
  const unclear = result.analysis.unclear.map((i) => i.text);
  assert.ok(unclear.some((i) => i.startsWith('Deadline needs an exact date')));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.pages.status, 'MISSING');
  assert.equal(checklistByKey.content.status, 'MISSING');
});

// S3: exactly one confirmed deliverable with the full phrase as its quote
test('S3 single confirmed deliverable: quote is the full phrase, text is website for a shop', () => {
  const result = analyzeText(S3);
  const deliverables = result.analysis.confirmed.filter((i) => i.category === 'deliverable');
  assert.equal(deliverables.length, 1, `expected exactly one confirmed deliverable, got ${deliverables.length}`);
  const d = deliverables[0];
  assert.equal(d.text, 'website for a shop');
  assert.equal(d.quote, 'apni dukaan ke liye ek simple website');
  assert.equal(S3.slice(d.start, d.end), d.quote, 'quote must match requestText.slice(start, end)');
  assert.equal(d.field, 'deliverable');
  assert.equal(d.start, 6);
  assert.equal(d.end, 43);
});

// S1-S5: no two findings of the same category may share identical quote and offsets
test('S1-S5: no duplicate (category, quote, start, end) across findings', () => {
  for (const request of [S1, S2, S3, S4, S5]) {
    const result = analyzeText(request);
    const seen = new Set();
    for (const item of [...result.analysis.confirmed, ...result.analysis.unclear]) {
      if (item.label === 'MISSING') continue;
      const key = `${item.category}:${item.quote}:${item.start}:${item.end}`;
      assert.ok(!seen.has(key), `${request}: duplicate ${key}`);
      seen.add(key);
      assert.equal(request.slice(item.start, item.end), item.quote, `quote mismatch: ${item.quote}`);
    }
  }
});

test('S4 yoga studio: exact date confirmed, no deadline or pages questions', () => {
  const result = analyzeText(S4);
  checkQuotes(S4, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  assert.ok(confirmed.includes('website for my yoga studio'));
  assert.ok(confirmed.includes('5-page'));
  assert.ok(confirmed.includes('by 15 March'));
  assert.ok(confirmed.includes('I will provide the text and photos'));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.deadline.status, 'CONFIRMED');
  assert.equal(checklistByKey.pages.status, 'CONFIRMED');
  assert.equal(checklistByKey.content.status, 'CONFIRMED');
  const qFields = result.questions.map((q) => q.field);
  assert.ok(!qFields.includes('deadline'));
  assert.ok(!qFields.includes('pages'));
  assert.ok(qFields.includes('budget'));
  assert.ok(qFields.includes('features'));
  assert.ok(qFields.includes('design'));
});

test('S5 quick website: time words classified once', () => {
  const result = analyzeText(S5);
  checkQuotes(S5, result.analysis);
  const unclear = result.analysis.unclear.map((i) => i.text);
  const deadlineUnclear = unclear.filter((i) => i.startsWith('Deadline needs an exact date'));
  assert.equal(deadlineUnclear.length, 1, 'time words classified once');
  assert.ok(unclear.some((i) => i === 'modern'));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.design.status, 'UNCLEAR');
  assert.equal(checklistByKey.deadline.status, 'UNCLEAR');
});

// ---- Exact S1 checklist test ----

test('S1 exact checklist: deliverable/features/content CONFIRMED, design/deadline UNCLEAR, rest MISSING', () => {
  const result = analyzeText(S1);
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.deliverable.status, 'CONFIRMED');
  assert.equal(checklistByKey.features.status, 'CONFIRMED');
  assert.equal(checklistByKey.content.status, 'CONFIRMED');
  assert.equal(checklistByKey.deliverable.value, 'website for my bakery');
  assert.equal(checklistByKey.features.value, 'online order form');
  assert.equal(checklistByKey.content.value, "I'll send the photos");
  assert.equal(checklistByKey.design.status, 'UNCLEAR');
  assert.equal(checklistByKey.deadline.status, 'UNCLEAR');
  assert.equal(checklistByKey.pages.status, 'MISSING');
  assert.equal(checklistByKey.budget.status, 'MISSING');
  assert.equal(checklistByKey.revisions.status, 'MISSING');
  assert.equal(checklistByKey.definition_of_done.status, 'MISSING');
  assert.equal(checklistByKey.domain_hosting.status, 'MISSING');
  assert.equal(checklistByKey.pages.value, 'To be confirmed');
  assert.equal(checklistByKey.budget.value, 'To be confirmed');
  assert.equal(checklistByKey.revisions.value, 'To be confirmed');
  assert.equal(checklistByKey.definition_of_done.value, 'To be confirmed');
  assert.equal(checklistByKey.domain_hosting.value, 'To be confirmed');
});

// ---- Generic S1-S5 test: no Confirmed/Unclear finding maps to a MISSING checklist field ----

test('S1-S5: every Confirmed/Unclear finding maps to a checklist field that is not MISSING', () => {
  const scenarios = [S1, S2, S3, S4, S5];
  for (const request of scenarios) {
    const result = analyzeText(request);
    const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
    for (const item of [...result.analysis.confirmed, ...result.analysis.unclear]) {
      assert.ok(item.field, `${request}: finding has no field: ${item.text}`);
      assert.ok(checklistByKey[item.field], `${request}: finding field ${item.field} not in checklist: ${item.text}`);
      assert.notEqual(checklistByKey[item.field].status, 'MISSING', `${request}: Confirmed/Unclear finding maps to MISSING checklist field '${item.field}': ${item.text}`);
    }
    // No finding may be dropped silently
    assert.equal(result.unmappedFindings.length, 0, `${request}: unmapped findings: ${JSON.stringify(result.unmappedFindings)}`);
  }
});

// ---- R6: informal cafe website (typographic apostrophe) ----

const R6 = "Hey! I want a modern website for my cafe with a menu page and a contact form. I'll send the photos. Need it ASAP, budget is flexible.";

test('R6 informal cafe website: confirmed features/content, unclear deadline/budget/design', () => {
  const result = analyzeText(R6);
  checkQuotes(R6, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  const unclear = result.analysis.unclear.map((i) => i.text);
  assert.ok(confirmed.includes('website for my cafe'));
  assert.ok(confirmed.includes('menu page'));
  assert.ok(confirmed.includes('contact form'));
  assert.ok(confirmed.includes("I'll send the photos"));
  assert.ok(unclear.some((i) => i === 'modern'));
  assert.equal(unclear.filter((i) => i.startsWith('Deadline needs an exact date')).length, 1, 'ASAP deadline classified once');
  assert.ok(unclear.some((i) => i === 'budget is flexible'));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.deliverable.status, 'CONFIRMED');
  assert.equal(checklistByKey.features.status, 'CONFIRMED');
  assert.equal(checklistByKey.content.status, 'CONFIRMED');
  assert.equal(checklistByKey.design.status, 'UNCLEAR');
  assert.equal(checklistByKey.deadline.status, 'UNCLEAR');
  assert.equal(checklistByKey.budget.status, 'UNCLEAR');
  assert.equal(checklistByKey.pages.status, 'MISSING');
  assert.equal(checklistByKey.revisions.status, 'MISSING');
  assert.equal(checklistByKey.definition_of_done.status, 'MISSING');
  assert.equal(checklistByKey.domain_hosting.status, 'MISSING');
});

// ---- R7: casual request (lowercase, u/ppl/pls, need a site) ----

const R7 = "hi, my friend recommended u. we r starting a small cafe in pune and need a site where ppl can see menu and book tables. want it clean and professional. launch is end of january. i can share logo and photos. budget not decided yet. pls let me know";

test('R7 casual cafe site: confirmed site/features/content, unclear design/deadline/budget', () => {
  const result = analyzeText(R7);
  checkQuotes(R7, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.text);
  const unclear = result.analysis.unclear.map((i) => i.text);
  assert.ok(confirmed.some((t) => t === 'site'), `expected confirmed 'site', got ${JSON.stringify(confirmed)}`);
  assert.ok(confirmed.includes('see menu and book tables'));
  assert.ok(confirmed.includes('i can share logo and photos'));
  assert.ok(unclear.includes('clean'));
  assert.ok(unclear.includes('professional'));
  assert.ok(unclear.includes('end of january'));
  assert.ok(unclear.includes('budget not decided yet'));
  const checklistByKey = Object.fromEntries(result.checklist.map((c) => [c.key, c]));
  assert.equal(checklistByKey.deliverable.status, 'CONFIRMED');
  assert.equal(checklistByKey.features.status, 'CONFIRMED');
  assert.equal(checklistByKey.content.status, 'CONFIRMED');
  assert.equal(checklistByKey.design.status, 'UNCLEAR');
  assert.equal(checklistByKey.deadline.status, 'UNCLEAR');
  assert.equal(checklistByKey.budget.status, 'UNCLEAR');
  assert.equal(checklistByKey.pages.status, 'MISSING');
  assert.equal(checklistByKey.revisions.status, 'MISSING');
  assert.equal(checklistByKey.definition_of_done.status, 'MISSING');
  assert.equal(checklistByKey.domain_hosting.status, 'MISSING');
});

// ---- Additional tests ----

test('curly apostrophe S1 produces same verified quotes', () => {
  const curly = "I need a website for my bakery with an online order form. Make it look nice, and I need it before Diwali. I\u2019ll send the photos.";
  const result = analyzeText(curly);
  checkQuotes(curly, result.analysis);
  const confirmed = result.analysis.confirmed.map((i) => i.quote);
  assert.ok(confirmed.some((q) => q.includes('I\u2019ll send the photos') || q.includes("I'll send the photos")));
});

test('repeated paragraph does not duplicate findings', () => {
  const repeated = 'Build a modern website quickly. Build a modern website quickly.';
  const result = analyzeText(repeated);
  const confirmed = result.analysis.confirmed;
  const unclear = result.analysis.unclear;
  const all = [...confirmed, ...unclear];
  const quotes = all.map((i) => i.quote);
  assert.equal(quotes.length, new Set(quotes).size, 'no duplicate quotes');
});

test('HTML/script payload returned as plain text in verifiedQuotes', () => {
  const request = '<script>alert("xss")</script> Build a website';
  const result = analyzeText(request);
  assert.equal(result.success, true);
  for (const item of [...result.analysis.confirmed, ...result.analysis.unclear]) {
    assert.equal(request.slice(item.start, item.end), item.quote);
  }
});

const canLoadServer = ['express', 'cors', 'helmet', 'express-rate-limit', 'dotenv'].every((name) => {
  try { require.resolve(name); return true; } catch { return false; }
});

test('API validation: invalid JSON, unknown route, empty text, over-limit, no history', { skip: !canLoadServer }, async () => {
  const app = require('../server');
  const server = app.listen(0);
  return new Promise((resolve, reject) => {
    server.once('listening', async () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      try {
        // Invalid JSON
        const badJson = await fetch(`${base}/api/analyze`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json',
        });
        assert.equal(badJson.status, 400);
        const badJsonData = await badJson.json();
        assert.equal(badJsonData.error.code, 'INVALID_JSON');

        // Empty text
        const empty = await fetch(`${base}/api/analyze`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: '  ' }),
        });
        assert.equal(empty.status, 400);
        const emptyData = await empty.json();
        assert.equal(emptyData.error.code, 'INVALID_REQUEST_TEXT');
        assert.equal(emptyData.error.message, 'Your request cannot be empty.');

        // Non-string / missing field
        const nonString = await fetch(`${base}/api/analyze`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: 123 }),
        });
        assert.equal(nonString.status, 400);
        const nonStringData = await nonString.json();
        assert.equal(nonStringData.error.code, 'INVALID_REQUEST_TEXT');
        assert.equal(nonStringData.error.message, 'Please send your request as text.');

        // Over-limit text
        const huge = await fetch(`${base}/api/analyze`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: 'x'.repeat(12001) }),
        });
        assert.equal(huge.status, 413);
        const hugeData = await huge.json();
        assert.equal(hugeData.error.code, 'REQUEST_TOO_LARGE');
        assert.equal(hugeData.error.message, 'Your request must be 12,000 characters or fewer.');

        // Unknown route
        const unknown = await fetch(`${base}/api/nonexistent`);
        assert.equal(unknown.status, 404);

        // No history route
        const history = await fetch(`${base}/api/history`);
        assert.equal(history.status, 404);

        // Valid analyze has no analysisId
        const analyzed = await fetch(`${base}/api/analyze`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestText: 'Build a bakery website with online ordering.' }),
        });
        assert.equal(analyzed.status, 200);
        const saved = await analyzed.json();
        assert.ok(!saved.analysisId);

        resolve();
      } catch (error) { reject(error); }
      finally { server.close(); }
    });
  });
});


test('handles varied custom requests outside the 5 examples', () => {
  // 1. Mobile app with login, tracking, UPI payment, INR budget, exact date
  const mobileReq = 'I need a mobile app for food delivery with user login, live order tracking, and UPI payment. Budget is 50000 INR and I need it by 25 May.';
  const mobileRes = analyzeText(mobileReq);
  checkQuotes(mobileReq, mobileRes.analysis);
  assert.equal(mobileRes.unmappedFindings.length, 0);
  const mobileChecklist = Object.fromEntries(mobileRes.checklist.map((c) => [c.key, c]));
  assert.equal(mobileChecklist.deliverable.status, 'CONFIRMED');
  assert.equal(mobileChecklist.deliverable.value, 'mobile app for food delivery');
  assert.equal(mobileChecklist.features.status, 'CONFIRMED');
  assert.match(mobileChecklist.features.value, /user login/i);
  assert.match(mobileChecklist.features.value, /live order tracking/i);
  assert.match(mobileChecklist.features.value, /UPI payment/i);
  assert.equal(mobileChecklist.budget.status, 'CONFIRMED');
  assert.equal(mobileChecklist.deadline.status, 'CONFIRMED');

  // 2. E-commerce store with $ budget and vague deadline/design
  const storeReq = 'Build an e-commerce store for handmade jewelry with shopping cart, filters, and Stripe checkout. Clean look, around $1500, launch next month.';
  const storeRes = analyzeText(storeReq);
  checkQuotes(storeReq, storeRes.analysis);
  assert.equal(storeRes.unmappedFindings.length, 0);
  const storeChecklist = Object.fromEntries(storeRes.checklist.map((c) => [c.key, c]));
  assert.equal(storeChecklist.deliverable.status, 'CONFIRMED');
  assert.equal(storeChecklist.deliverable.value, 'e-commerce store for handmade jewelry');
  assert.equal(storeChecklist.budget.status, 'CONFIRMED');
  assert.equal(storeChecklist.budget.value, '$1500');
  assert.equal(storeChecklist.deadline.status, 'UNCLEAR');
  assert.equal(storeChecklist.design.status, 'UNCLEAR');

  // 3. Detailed logo request with company name, usage, formats, concepts, revisions
  const logoReq = 'I need a logo for my cafe called Bean & Leaf. Use it on packaging and Instagram. Send SVG and PNG files, 3 concepts, 2 revisions, budget Rs 8000, by 5 May.';
  const logoRes = analyzeText(logoReq);
  checkQuotes(logoReq, logoRes.analysis);
  assert.equal(logoRes.unmappedFindings.length, 0);
  const logoChecklist = Object.fromEntries(logoRes.checklist.map((c) => [c.key, c]));
  assert.equal(logoChecklist.company_name.status, 'CONFIRMED');
  assert.equal(logoChecklist.company_name.value, 'Bean & Leaf');
  assert.equal(logoChecklist.file_formats.status, 'CONFIRMED');
  assert.equal(logoChecklist.concepts.status, 'CONFIRMED');
  assert.equal(logoChecklist.revisions.status, 'CONFIRMED');
  assert.equal(logoChecklist.budget.status, 'CONFIRMED');
  assert.equal(logoChecklist.deadline.status, 'CONFIRMED');

  // 4. Custom novel project idea outside predefined deliverable keywords
  const customReq = 'We want to build an expense splitter for roommates with receipt scanning, group balances, and dark theme. Done when users can settle balances.';
  const customRes = analyzeText(customReq);
  checkQuotes(customReq, customRes.analysis);
  assert.equal(customRes.unmappedFindings.length, 0);
  const customChecklist = Object.fromEntries(customRes.checklist.map((c) => [c.key, c]));
  assert.equal(customChecklist.deliverable.status, 'CONFIRMED');
  assert.equal(customChecklist.deliverable.value, 'expense splitter for roommates');
  assert.equal(customChecklist.features.status, 'CONFIRMED');
  assert.match(customChecklist.features.value, /receipt scanning/i);
  assert.match(customChecklist.features.value, /group balances/i);
  assert.equal(customChecklist.design.status, 'CONFIRMED');
  assert.equal(customChecklist.definition_of_done.status, 'CONFIRMED');

  // 5. Missing deliverable triggers deliverable question first
  const vagueReq = 'Need something ASAP, budget is $500.';
  const vagueRes = analyzeText(vagueReq);
  checkQuotes(vagueReq, vagueRes.analysis);
  assert.equal(vagueRes.questions[0].field, 'deliverable');
});


test('analyzes product/startup descriptions like TerraPod', () => {
  const req = 'TerraPod is a startup that develops smart indoor gardening kits for people living in apartments. Its products include self-watering plant pots, automated irrigation systems, soil moisture sensors, and compact vertical gardens. The products help people grow herbs, vegetables, and decorative plants without requiring gardening experience.';
  const res = analyzeText(req);
  checkQuotes(req, res.analysis);
  assert.equal(res.unmappedFindings.length, 0);
  const checklist = Object.fromEntries(res.checklist.map((c) => [c.key, c]));
  assert.equal(checklist.deliverable.status, 'CONFIRMED');
  assert.match(checklist.deliverable.value, /smart indoor gardening kits/i);
  assert.equal(checklist.features.status, 'CONFIRMED');
  assert.match(checklist.features.value, /self-watering plant pots/i);
  assert.match(checklist.features.value, /automated irrigation systems/i);
  assert.match(checklist.features.value, /soil moisture sensors/i);
  assert.match(checklist.features.value, /compact vertical gardens/i);
  const qText = res.questions.map((q) => q.question).join(' | ');
  assert.match(qText, /smart indoor gardening kits/i);
  assert.match(qText, /self-watering plant pots/i);
});
