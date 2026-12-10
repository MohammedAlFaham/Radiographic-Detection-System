import test from 'node:test';
import assert from 'node:assert/strict';
import { containsLikelyPatientData } from './privacy.ts';
import { errorReportContainsPatientData } from '../reports/validation.ts';

test('blocks email addresses in discussion text', () => {
  assert.equal(containsLikelyPatientData('Contact person@example.com'), true);
});

test('blocks Indian mobile phone numbers in discussion text', () => {
  assert.equal(containsLikelyPatientData('Call 9876543210 for details'), true);
});

test('blocks phone numbers with country codes and separators', () => {
  assert.equal(containsLikelyPatientData('Call +91 (98765) 43210'), true);
});

test('blocks long ID-like digit strings', () => {
  assert.equal(containsLikelyPatientData('Record number 123456789012'), true);
});

test('blocks patient name disclosure phrases', () => {
  assert.equal(containsLikelyPatientData('The patient name is John'), true);
  assert.equal(containsLikelyPatientData('name of the patient: John'), true);
});

test('allows anonymised clinical discussion text', () => {
  assert.equal(containsLikelyPatientData('An anonymised discussion about model limitations.'), false);
});


test('error report validation blocks identifying data in the editable prediction field', () => {
  assert.equal(errorReportContainsPatientData({ predicted: 'Contact person@example.com' }), true);
});

test('error report validation blocks phone numbers in the actual finding field', () => {
  assert.equal(errorReportContainsPatientData({ actual: 'Call +91 98765 43210' }), true);
});

test('error report validation blocks long IDs in the description field', () => {
  assert.equal(errorReportContainsPatientData({ description: 'Record number 123456789012' }), true);
});

test('error report validation allows anonymised report text', () => {
  assert.equal(errorReportContainsPatientData({
    predicted: 'Pneumonia',
    actual: 'Other / not supported',
    description: 'The prototype returned an unexpected class on an anonymised test case.',
  }), false);
});
