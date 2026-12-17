import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, defaultInputs } from '../src/calculate.js';
import { countryForCurrency, suggestedRate } from '../src/countries.js';
import { formatCurrency } from '../src/format.js';
import { translations } from '../src/translations.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} != ${expected}`);

test('default inputs give the v2 results', () => {
  const r = calculate(defaultInputs);
  near(r.totalAnnualBenefit, 2_225_000);
  near(r.netAnnualBenefit, 2_025_000);
  near(r.totalPocInvestment, 150_000);
  near(r.roiYear1, 1350);
  near(r.netProfitImprovement, 135);
});

test('NPV discounts yearly benefits and counts deployment once', () => {
  near(calculate({ ...defaultInputs, discountRate: 0 }).fiveYearNPV, 9_975_000);
  const annuity = (1 - 1.1 ** -5) / 0.1;
  near(calculate({ ...defaultInputs, discountRate: 10 }).fiveYearNPV, 2_025_000 * annuity - 150_000);
});

test('suggested rate follows the country', () => {
  assert.equal(suggestedRate('US'), 8.4);
  assert.equal(suggestedRate('BR'), 11.4);
  assert.equal(countryForCurrency('BRL', 'pt', 'US'), 'BR');
  assert.equal(countryForCurrency('EUR', 'es', 'IT'), 'IT');
  assert.equal(countryForCurrency('USD', 'es', 'PA'), 'PA');
});

test('never pays back when deployment costs more than the benefit', () => {
  const r = calculate({ ...defaultInputs, annualDeploymentCost: 5000 });
  assert.ok(r.netAnnualBenefit < 0);
  assert.equal(r.paybackMonths, null);
});

test('empty fields count as zero', () => {
  const r = calculate({ ...defaultInputs, pocCostPerPhase: '', netMargin: '' });
  assert.equal(r.roiYear1, null);
  assert.equal(r.netProfitImprovement, null);
});

test('formats currencies, including negative amounts', () => {
  assert.equal(formatCurrency(1_500_000, 'USD', 'en'), '$1.5M');
  assert.equal(formatCurrency(-1_500_000, 'USD', 'en'), '-$1.5M');
  assert.equal(formatCurrency(2_025_000, 'BRL', 'pt'), 'R$2,0M');
  assert.equal(formatCurrency(150_000, 'EUR', 'es'), '150K€');
});

test('every language has the same text keys', () => {
  const keys = Object.keys(translations.en).sort();
  for (const lang of ['es', 'pt']) assert.deepEqual(Object.keys(translations[lang]).sort(), keys);
});
