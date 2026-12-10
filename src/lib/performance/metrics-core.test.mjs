import test from 'node:test';
import assert from 'node:assert/strict';

const MODEL_CLASSES = ['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19'];
const round4 = (value) => Math.round((value + Number.EPSILON) * 10_000) / 10_000;
const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

// Test-only reference calculation. Production always uses the role-checked
// PostgreSQL get_model_metrics(from_date) RPC.
function calculateReferenceMetrics(reviews) {
  const total = reviews.length;
  const correct = reviews.filter((review) => review.predicted_class === review.confirmed_class).length;
  const otherCount = reviews.filter((review) => review.confirmed_class === 'Other / not supported').length;
  const enoughOverall = total >= 30;
  const classMetrics = {};
  const macroRows = [];

  for (const className of MODEL_CLASSES) {
    const sampleSize = reviews.filter((review) => review.confirmed_class === className).length;
    const truePositive = reviews.filter((review) => review.predicted_class === className && review.confirmed_class === className).length;
    const falsePositive = reviews.filter((review) => review.predicted_class === className && review.confirmed_class !== className).length;
    const falseNegative = reviews.filter((review) => review.confirmed_class === className && review.predicted_class !== className).length;
    const enoughClass = sampleSize >= 10;
    const precisionRaw = enoughOverall && enoughClass && truePositive + falsePositive > 0
      ? truePositive / (truePositive + falsePositive) : null;
    const recallRaw = enoughOverall && enoughClass && truePositive + falseNegative > 0
      ? truePositive / (truePositive + falseNegative) : null;
    const f1Raw = precisionRaw !== null && recallRaw !== null && precisionRaw + recallRaw > 0
      ? 2 * precisionRaw * recallRaw / (precisionRaw + recallRaw) : null;

    const precision = precisionRaw === null ? null : round4(precisionRaw);
    const recall = recallRaw === null ? null : round4(recallRaw);
    const f1 = precision === null || recall === null || precision + recall === 0
      ? null : round4(2 * precision * recall / (precision + recall));

    classMetrics[className] = {
      sample_size: sampleSize,
      true_positive: truePositive,
      false_positive: falsePositive,
      false_negative: falseNegative,
      precision,
      recall,
      f1,
      status: !enoughClass ? 'Insufficient data' : !enoughOverall ? `Not enough data yet (${total} of 30 reviews)` : 'available',
    };
    if (enoughClass) macroRows.push({ sampleSize, precision: precisionRaw, recall: recallRaw, f1: f1Raw });
  }

  const macroPrecision = mean(macroRows.map((row) => row.precision).filter((value) => value !== null));
  const macroRecall = mean(macroRows.map((row) => row.recall).filter((value) => value !== null));
  const macroF1 = mean(macroRows.map((row) => row.f1).filter((value) => value !== null));

  return {
    total_reviews: total,
    correct_reviews: correct,
    cases_marked_other: otherCount,
    overall_accuracy: enoughOverall && total > 0 ? round4(correct / total) : null,
    overall_status: enoughOverall ? 'available' : `Not enough data yet (${total} of 30 reviews)`,
    class_metrics: classMetrics,
    macro_average: {
      precision: macroPrecision === null ? null : round4(macroPrecision),
      recall: macroRecall === null ? null : round4(macroRecall),
      f1: macroF1 === null ? null : round4(macroF1),
      classes_included: macroRows.length,
      sample_size: macroRows.reduce((sum, row) => sum + row.sampleSize, 0),
    },
  };
}

// All fictional reviews below exist only in this test file. They are never
// inserted into Supabase, public.scan_reviews, or any application data table.
const testOnlyReviews = [];
function addTestCases(predicted, confirmed, count) {
  for (let index = 0; index < count; index += 1) {
    testOnlyReviews.push({ predicted_class: predicted, confirmed_class: confirmed });
  }
}

addTestCases('Normal', 'Normal', 8);
addTestCases('Pneumonia', 'Normal', 1);
addTestCases('COVID-19', 'Normal', 1);
addTestCases('Pneumonia', 'Pneumonia', 7);
addTestCases('Normal', 'Pneumonia', 2);
addTestCases('COVID-19', 'Pneumonia', 1);
addTestCases('Tuberculosis', 'Tuberculosis', 9);
addTestCases('COVID-19', 'Tuberculosis', 1);
addTestCases('COVID-19', 'COVID-19', 6);
addTestCases('Pneumonia', 'COVID-19', 2);
addTestCases('Normal', 'COVID-19', 1);
addTestCases('Tuberculosis', 'COVID-19', 1);
addTestCases('Normal', 'Other / not supported', 1);
addTestCases('Pneumonia', 'Other / not supported', 1);
addTestCases('Tuberculosis', 'Other / not supported', 1);

test('Other / not supported is incorrect overall and a false positive for the predicted supported class', () => {
  const metrics = calculateReferenceMetrics(testOnlyReviews);
  assert.equal(metrics.total_reviews, 43);
  assert.equal(metrics.correct_reviews, 30);
  assert.equal(metrics.cases_marked_other, 3);
  assert.equal(metrics.overall_accuracy, 0.6977);
  assert.equal(metrics.class_metrics.Normal.false_positive, 4);
  assert.equal(metrics.class_metrics.Pneumonia.false_positive, 4);
  assert.equal(metrics.class_metrics.Tuberculosis.false_positive, 2);
});

test('per-class precision, recall and F1 follow the PDF definitions', () => {
  const metrics = calculateReferenceMetrics(testOnlyReviews);
  assert.deepEqual(
    { precision: metrics.class_metrics.Normal.precision, recall: metrics.class_metrics.Normal.recall, f1: metrics.class_metrics.Normal.f1, sampleSize: metrics.class_metrics.Normal.sample_size },
    { precision: 0.6667, recall: 0.8, f1: 0.7273, sampleSize: 10 },
  );
  assert.deepEqual(
    { precision: metrics.class_metrics.Pneumonia.precision, recall: metrics.class_metrics.Pneumonia.recall, f1: metrics.class_metrics.Pneumonia.f1 },
    { precision: 0.6364, recall: 0.7, f1: 0.6667 },
  );
  assert.deepEqual(
    { precision: metrics.class_metrics.Tuberculosis.precision, recall: metrics.class_metrics.Tuberculosis.recall, f1: metrics.class_metrics.Tuberculosis.f1 },
    { precision: 0.8182, recall: 0.9, f1: 0.8572 },
  );
  assert.deepEqual(
    { precision: metrics.class_metrics['COVID-19'].precision, recall: metrics.class_metrics['COVID-19'].recall, f1: metrics.class_metrics['COVID-19'].f1 },
    { precision: 0.6667, recall: 0.6, f1: 0.6316 },
  );
});

test('macro averages are the plain average across classes with enough data', () => {
  const metrics = calculateReferenceMetrics(testOnlyReviews);
  assert.deepEqual(metrics.macro_average, {
    precision: 0.697,
    recall: 0.75,
    f1: 0.7207,
    classes_included: 4,
    sample_size: 40,
  });
});

test('hides percentages below 30 total reviews and marks classes below 10 as insufficient', () => {
  const metrics = calculateReferenceMetrics(testOnlyReviews.slice(0, 20));
  assert.equal(metrics.overall_accuracy, null);
  assert.equal(metrics.overall_status, 'Not enough data yet (20 of 30 reviews)');
  assert.equal(metrics.class_metrics.Normal.status, 'Not enough data yet (20 of 30 reviews)');
  assert.equal(metrics.class_metrics.Tuberculosis.status, 'Insufficient data');
  assert.equal(metrics.class_metrics.Normal.precision, null);
  assert.equal(metrics.macro_average.precision, null);
});

test('uses N/A for a zero precision denominator', () => {
  const noPredictionsForNormal = [];
  for (let index = 0; index < 10; index += 1) noPredictionsForNormal.push({ predicted_class: 'Pneumonia', confirmed_class: 'Normal' });
  for (let index = 0; index < 20; index += 1) noPredictionsForNormal.push({ predicted_class: 'Pneumonia', confirmed_class: 'Pneumonia' });
  const metrics = calculateReferenceMetrics(noPredictionsForNormal);
  assert.equal(metrics.class_metrics.Normal.precision, null);
  assert.equal(metrics.class_metrics.Normal.recall, 0);
  assert.equal(metrics.class_metrics.Normal.f1, null);
});
