import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, defaultInputs } from '../src/calculate.js';
import { countryForCurrency, suggestedRate } from '../src/countries.js';
import { formatCurrency } from '../src/format.js';
import { translations } from '../src/translations.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} != ${expected}`);

test('default inputs give the expected results', () => {
  const r = calculate(defaultInputs);
  near(r.totalAnnualBenefit, 2_225_000);
  near(r.netAnnualBenefit, 2_025_000);
  near(r.totalPocInvestment, 150_000);
  near(r.yearOneInvestment, 350_000);
  near(r.roiYear1, (1_875_000 / 350_000) * 100);
  near(r.paybackMonths, 350_000 / (2_225_000 / 12));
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

test('payback after year 1 includes later deployment costs', () => {
  // Benefit 109K a year, deployment 40K a year, PoC 150K: covered during year 3.
  const r = calculate({ ...defaultInputs, grossRevenue: 2, numberOfStores: 1, annualDeploymentCost: 40 });
  near(r.totalAnnualBenefit, 109_000);
  near(r.paybackMonths, 270_000 / (109_000 / 12));
});

test('loss-making customers see how much of the loss is removed', () => {
  // Default benefit is 2.025M a year.
  near(calculate({ ...defaultInputs, netMargin: -8.1 }).lossReduction, 50);
  assert.equal(calculate({ ...defaultInputs, netMargin: -3 }).lossReduction, null); // becomes a profit
  assert.equal(calculate(defaultInputs).lossReduction, null);
});

test('never pays back when deployment costs more than the benefit', () => {
  const r = calculate({ ...defaultInputs, annualDeploymentCost: 5000 });
  assert.ok(r.netAnnualBenefit < 0);
  assert.equal(r.paybackMonths, null);
});

test('empty fields count as zero', () => {
  const r = calculate({ ...defaultInputs, pocCostPerPhase: '', annualDeploymentCost: '', netMargin: '' });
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
