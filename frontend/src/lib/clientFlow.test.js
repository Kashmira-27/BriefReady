import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  detectRequestType,
  buildLinkFields,
  combineAnswers,
  answersMatchChecklist,
  readinessChange,
  keepPreviousAi,
  clientBadgeInfo,
  fieldLabel,
  buildAppliedBanner,
  detectCurrency,
  applyBriefEditsToChecklist,
  computeReadinessFromChecklist,
} from './clientFlow.js';

function loadSample(name) {
  const url = new URL(`../../../shared/${name}`, import.meta.url);
  const parsed = JSON.parse(fs.readFileSync(url, 'utf8'));
  return parsed.response || parsed;
}

const mergeSample = loadSample('merge.sample.json');
const aiOffSample = loadSample('analyze-en-ai-off.sample.json');
const aiOnSample = loadSample('analyze-en-ai-on.sample.json');

test('detectRequestType: website samples with pages/domain_hosting keys', () => {
  assert.equal(detectRequestType(mergeSample.checklist), 'website');
  assert.equal(detectRequestType(aiOffSample.checklist), 'website');
  assert.equal(detectRequestType([{ key: 'domain_hosting' }]), 'website');
  assert.equal(detectRequestType([{ key: 'pages' }]), 'website');
});

test('detectRequestType: logo when company_name and usage are present', () => {
  assert.equal(
    detectRequestType([{ key: 'company_name' }, { key: 'usage' }, { key: 'file_formats' }]),
    'logo'
  );
  // Logo wins even if website keys are also present.
  assert.equal(
    detectRequestType([{ key: 'company_name' }, { key: 'usage' }, { key: 'pages' }]),
    'logo'
  );
});

test('detectRequestType: generic for missing, null and partial keys', () => {
  assert.equal(detectRequestType(null), 'generic');
  assert.equal(detectRequestType(undefined), 'generic');
  assert.equal(detectRequestType([]), 'generic');
  assert.equal(detectRequestType('nope'), 'generic');
  assert.equal(detectRequestType([{ key: 'deliverable' }, { key: 'company_name' }]), 'generic');
  assert.equal(detectRequestType([{ key: 'usage' }]), 'generic');
});

test('buildLinkFields: ai-off sample ordered by rule questions then checklist, max 8', () => {
  assert.deepEqual(buildLinkFields(aiOffSample.checklist, aiOffSample.questions), [
    'deadline',
    'budget',
    'pages',
    'design',
    'content',
    'revisions',
    'definition_of_done',
    'domain_hosting',
  ]);
});

test('buildLinkFields: merge sample open fields in question order', () => {
  assert.deepEqual(buildLinkFields(mergeSample.checklist, mergeSample.questions), [
    'pages',
    'features',
    'content',
    'domain_hosting',
    'revisions',
    'definition_of_done',
  ]);
});

test('buildLinkFields: AI questions do not influence ordering (ai-on sample)', () => {
  assert.deepEqual(
    buildLinkFields(aiOnSample.checklist, aiOnSample.questions),
    buildLinkFields(aiOffSample.checklist, aiOffSample.questions)
  );
});

test('buildLinkFields: never includes deliverable or unknown fields, dedupes duplicate keys', () => {
  const checklist = [
    { key: 'deliverable', status: 'UNCLEAR' },
    { key: 'budget', status: 'MISSING' },
    { key: 'budget', status: 'MISSING' },
    { key: 'target_audience', status: 'MISSING' },
    { key: 'pages', status: 'CONFIRMED' },
    { key: 'design', status: 'UNCLEAR' },
  ];
  assert.deepEqual(buildLinkFields(checklist, []), ['budget', 'design']);
});

test('buildLinkFields: missing arrays and null inputs give an empty list', () => {
  assert.deepEqual(buildLinkFields(null, null), []);
  assert.deepEqual(buildLinkFields(undefined, undefined), []);
  assert.deepEqual(buildLinkFields([], []), []);
  assert.deepEqual(buildLinkFields(aiOffSample.checklist, null).length, 8);
});

test('buildLinkFields: AI question fields are skipped for ordering', () => {
  const checklist = [
    { key: 'budget', status: 'MISSING' },
    { key: 'pages', status: 'MISSING' },
  ];
  const questions = [
    { question: 'AI?', field: 'pages', source: 'ai', aiGenerated: true },
    { question: 'Budget?', field: 'budget' },
  ];
  assert.deepEqual(buildLinkFields(checklist, questions), ['budget', 'pages']);
});

test('combineAnswers: latest answer per field wins', () => {
  const previous = [
    { field: 'budget', type: 'amount', value: 25000 },
    { field: 'design', type: 'option', value: 'minimal' },
  ];
  const next = [
    { field: 'budget', type: 'amount', value: 40000 },
    { field: 'pages', type: 'text', value: '5 pages' },
  ];
  assert.deepEqual(combineAnswers(previous, next), [
    { field: 'budget', type: 'amount', value: 40000 },
    { field: 'design', type: 'option', value: 'minimal' },
    { field: 'pages', type: 'text', value: '5 pages' },
  ]);
});

test('combineAnswers: missing and null inputs are safe', () => {
  assert.deepEqual(combineAnswers(null, null), []);
  assert.deepEqual(combineAnswers(undefined, [{ field: 'budget', type: 'amount', value: 1 }]), [
    { field: 'budget', type: 'amount', value: 1 },
  ]);
  assert.deepEqual(combineAnswers([{ field: 'budget', type: 'amount', value: 1 }], null), [
    { field: 'budget', type: 'amount', value: 1 },
  ]);
});

test('answersMatchChecklist: sample answers match the merge sample checklist', () => {
  const sampleRequest = JSON.parse(fs.readFileSync(new URL('../../../shared/merge.sample.json', import.meta.url), 'utf8'));
  assert.deepEqual(answersMatchChecklist(sampleRequest.request.answers, mergeSample.checklist), { ok: true });
  assert.deepEqual(answersMatchChecklist([], mergeSample.checklist), { ok: true });
});

test('answersMatchChecklist: unknown field is reported in badFields', () => {
  const result = answersMatchChecklist(
    [
      { field: 'budget', type: 'amount', value: 1000 },
      { field: 'target_audience', type: 'text', value: 'everyone' },
      { field: 'target_audience', type: 'text', value: 'again' },
    ],
    mergeSample.checklist
  );
  assert.deepEqual(result, { ok: false, badFields: ['target_audience'] });
});

test('answersMatchChecklist: missing inputs are safe', () => {
  assert.deepEqual(answersMatchChecklist(null, mergeSample.checklist), { ok: false, badFields: [] });
  assert.deepEqual(answersMatchChecklist([{ field: 'budget', type: 'amount', value: 1 }], null), {
    ok: false,
    badFields: ['budget'],
  });
  assert.deepEqual(answersMatchChecklist([{ field: 'budget', type: 'amount', value: 1 }], undefined), {
    ok: false,
    badFields: ['budget'],
  });
});

test('readinessChange: from ai-off sample to merge sample', () => {
  assert.deepEqual(readinessChange(aiOffSample.readiness, mergeSample.readiness), {
    from: 20,
    to: 40,
    completeFrom: 2,
    completeTo: 4,
    total: 10,
  });
});

test('readinessChange: baseline with no readiness and missing objects are safe', () => {
  assert.deepEqual(readinessChange(null, mergeSample.readiness), {
    from: 0, to: 40, completeFrom: 0, completeTo: 4, total: 10,
  });
  assert.deepEqual(readinessChange({}, null), {
    from: 0, to: 0, completeFrom: 0, completeTo: 0, total: 0,
  });
  assert.deepEqual(readinessChange(undefined, undefined), {
    from: 0, to: 0, completeFrom: 0, completeTo: 0, total: 0,
  });
});

test('keepPreviousAi: ai-on previous response supplies ai and its AI question at the end', () => {
  const mergedBefore = JSON.stringify(mergeSample);
  const result = keepPreviousAi(mergeSample, aiOnSample);
  assert.deepEqual(result.ai, aiOnSample.ai);
  const expectedQuestions = [
    ...mergeSample.questions,
    aiOnSample.questions.find((q) => q.source === 'ai' || q.aiGenerated === true),
  ];
  assert.deepEqual(result.questions, expectedQuestions);
  assert.equal(result.questions.at(-1).source, 'ai');
  // The merged response itself is not mutated.
  assert.equal(JSON.stringify(mergeSample), mergedBefore);
  assert.notEqual(result, mergeSample);
});

test('keepPreviousAi: no ai or no AI questions in previous response changes nothing', () => {
  const noAiAtAll = keepPreviousAi(mergeSample, { questions: [{ question: 'Rule?', field: 'budget' }] });
  assert.deepEqual(noAiAtAll, mergeSample);
  assert.equal(noAiAtAll.ai, undefined);

  const aiButNoAiQuestions = keepPreviousAi(mergeSample, aiOffSample);
  assert.deepEqual(aiButNoAiQuestions, mergeSample);
  assert.equal(aiButNoAiQuestions.ai, undefined);

  assert.deepEqual(keepPreviousAi(mergeSample, null), mergeSample);
  assert.deepEqual(keepPreviousAi(mergeSample, undefined), mergeSample);
});

test('clientBadgeInfo: confirmed client, unclear client, rules and missing fields', () => {
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'budget'), { client: true, stillUnclear: false });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'design'), { client: true, stillUnclear: false });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'deadline'), { client: true, stillUnclear: false });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'revisions'), { client: true, stillUnclear: true });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'deliverable'), { client: false });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, 'pages'), { client: false });
});

test('clientBadgeInfo: no client findings in ai-off sample; null inputs safe', () => {
  assert.deepEqual(clientBadgeInfo(aiOffSample.analysis, 'budget'), { client: false });
  assert.deepEqual(clientBadgeInfo(null, 'budget'), { client: false });
  assert.deepEqual(clientBadgeInfo(undefined, 'budget'), { client: false });
  assert.deepEqual(clientBadgeInfo(mergeSample.analysis, null), { client: false });
  assert.deepEqual(clientBadgeInfo({}, 'budget'), { client: false });
});

test('buildAppliedBanner: formats percentages, singular/plural field word, and unclear suffix', () => {
  assert.equal(
    buildAppliedBanner({ confirmedCount: 3, totalCount: 7, fromPct: 30, toPct: 60, unclearCount: 2 }),
    'Client answers applied: 3 of 7 fields confirmed. Readiness went from 30% to 60%. 2 still unclear.'
  );
  assert.equal(
    buildAppliedBanner({ confirmedCount: 1, totalCount: 1, fromPct: 10, toPct: 20, unclearCount: 0 }),
    'Client answers applied: 1 of 1 field confirmed. Readiness went from 10% to 20%.'
  );
  assert.equal(
    buildAppliedBanner({ confirmedCount: 0, totalCount: 1, fromPct: 30, toPct: 30, unclearCount: 1 }),
    'Client answers applied: 0 of 1 field confirmed. Readiness went from 30% to 30%. 1 still unclear.'
  );
  assert.equal(
    buildAppliedBanner({ confirmedCount: 1, totalCount: 5, fromPct: 20, toPct: 40, unclearCount: 0 }),
    'Client answers applied: 1 of 5 fields confirmed. Readiness went from 20% to 40%.'
  );
});

test('fieldLabel: uses checklist label, falls back to readable label instead of snake_case key', () => {
  assert.equal(fieldLabel(mergeSample.checklist, 'definition_of_done'), 'Definition of done');
  assert.equal(fieldLabel([], 'definition_of_done'), 'Definition of done');
  assert.equal(fieldLabel([], 'custom_extra_field'), 'Custom extra field');
});

test('detectCurrency detects EUR, GBP, USD, and INR from brief text', () => {
  assert.equal(detectCurrency('Budget: €2,500 – €3,000'), 'EUR');
  assert.equal(detectCurrency('Around £1,200'), 'GBP');
  assert.equal(detectCurrency('Budget is $1500'), 'USD');
  assert.equal(detectCurrency('Budget INR 50,000'), 'INR');
  assert.equal(detectCurrency('No budget stated'), null);
});

test('applyBriefEditsToChecklist and computeReadinessFromChecklist sync manual edits', () => {
  const edited = applyBriefEditsToChecklist(aiOffSample.checklist, {
    pages: '5 pages',
    deliverable: 'To be confirmed',
  });
  const pages = edited.find((c) => c.key === 'pages');
  const deliverable = edited.find((c) => c.key === 'deliverable');
  assert.equal(pages.status, 'CONFIRMED');
  assert.equal(pages.value, '5 pages');
  assert.equal(deliverable.status, 'MISSING');
  assert.equal(deliverable.value, 'To be confirmed');

  const readiness = computeReadinessFromChecklist(edited);
  assert.equal(readiness.totalFields, aiOffSample.checklist.length);
  assert.equal(readiness.completeFields, edited.filter((c) => c.status === 'CONFIRMED').length);
});
