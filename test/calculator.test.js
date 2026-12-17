import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, defaultInputs } from '../src/calculate.js';
import { countryForCurrency, suggestedRate } from '../src/countries.js';
import { formatCurrency } from '../src/format.js';
import { translations } from '../src/translations.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} != ${expected}`);

// A small, round example: 10M of perishables, all in one category.
const inputs = {
  ...defaultInputs, grossRevenue: 10, perishablePercentage: 100, numberOfStores: 1,
  wasteReductionRate: 50, targetDiscount: 30, laborSavingsPerStore: 0, stockoutRecovery: 0,
};
const none = { share: 0, cost: 60, waste: 0, returned: 0, lastDays: 0, discount: 0 };
const onlyMeat = (meat) => ({ produce: none, dairy: none, other: none, meat: { share: 100, cost: 60, returned: 0, ...meat } });

test('splits losses into waste at cost and discounts', () => {
  const r = calculate(inputs, onlyMeat({ waste: 3, lastDays: 6, discount: 40 }));
  near(r.wasteLoss, 180_000); // 300K thrown away at 60% cost
  near(r.discountLoss, 120_000); // 300K sold at 40% off
  near(r.wasteReductionSavings, 105_000); // 150K now sold at 30% off
  near(r.discountSavings, 30_000); // 300K sold at 30% off instead of 40%
});

test('a higher target discount never makes discounts deeper', () => {
  const r = calculate({ ...inputs, targetDiscount: 90 }, onlyMeat({ waste: 3, lastDays: 6, discount: 20 }));
  near(r.discountSavings, 0);
  near(r.wasteReductionSavings, 120_000);
});

test('waste above the near-expiry share does not create negative discounts', () => {
  near(calculate(inputs, onlyMeat({ waste: 5, lastDays: 2, discount: 30 })).discountLoss, 0);
});

test('recovered stockouts count as gross profit', () => {
  const r = calculate({ ...inputs, salesLostToStockouts: 4, stockoutRecovery: 50 }, onlyMeat({ waste: 0, lastDays: 0, discount: 0 }));
  near(r.stockoutReduction, 80_000); // 200K of sales at 40% margin
});

test('returned goods stay a cost, and only pay off through better prices', () => {
  const run = (supplierRecovery, cost = 60) =>
    calculate({ ...inputs, supplierRecovery }, onlyMeat({ cost, waste: 3, returned: 100, lastDays: 3, discount: 30 }));
  near(run(0).wasteLoss, 180_000); // same loss as without returns
  near(run(0).hiddenLoss, 180_000);
  near(run(0).wasteReductionSavings, 15_000); // 150K sold at 70%, minus the 60% credit
  near(run(100).wasteReductionSavings, 105_000); // everything won back: same as own waste
  near(run(0, 78).wasteReductionSavings, 0); // the credit is worth more than a 30% off sale
});

test('deployment is a central cost plus a cost per store', () => {
  const cost = (numberOfStores) =>
    calculate({ ...defaultInputs, numberOfStores, annualDeploymentCost: 200, deploymentPerStore: 5 }).annualDeploymentCost;
  near(cost(1), 205_000);
  near(cost(61), 505_000);
});

test('default inputs give the expected results', () => {
  const r = calculate(defaultInputs);
  near(r.perishableRevenue, 480_000_000);
  near(r.shareTotal, 100);
  near(r.laborSavings, 1_000_000);
  near(r.stockoutReduction, 3_744_000); // 480M x 3.9% x 50% x 40% margin
  near(r.wasteLoss, 10_019_520);
  // Produce has no returns, the other categories 50%.
  near(r.hiddenLoss, (10_019_520 - 1_866_240) / 2);
  near(r.wasteReductionSavings, 457_228.8 + (2_454_782.4 - 457_228.8) * ((0.7 + 0.4) / 2 / 0.7));
});

// Labor savings only, so the annual benefit is simply laborSavingsPerStore.
const fixedBenefit = (thousands, extra = {}) =>
  calculate({
    ...defaultInputs, grossRevenue: 50, numberOfStores: 1, wasteReductionRate: 0, targetDiscount: 100,
    stockoutRecovery: 0, deploymentPerStore: 0, pocMonths: 0, rolloutMonths: 1, laborSavingsPerStore: thousands, ...extra,
  });

test('NPV discounts yearly benefits and counts deployment once', () => {
  near(fixedBenefit(2225, { discountRate: 0 }).fiveYearNPV, 9_975_000);
  const annuity = (1 - 1.1 ** -5) / 0.1;
  near(fixedBenefit(2225, { discountRate: 10 }).fiveYearNPV, 2_025_000 * annuity - 150_000);
});

test('suggested rate follows the country', () => {
  assert.equal(suggestedRate('US'), 8.4);
  assert.equal(suggestedRate('BR'), 11.4);
  assert.equal(countryForCurrency('BRL', 'pt', 'US'), 'BR');
  assert.equal(countryForCurrency('EUR', 'es', 'IT'), 'IT');
  assert.equal(countryForCurrency('USD', 'es', 'PA'), 'PA');
});

test('payback counts deployment every month', () => {
  const r = fixedBenefit(109, { annualDeploymentCost: 40 });
  near(r.totalAnnualBenefit, 109_000);
  assert.equal(r.paybackMonths, 27); // 150K PoC / 5.75K net a month = 26.1
});

test('loss-making customers see how much of the loss is removed', () => {
  // Net benefit is 2.025M a year.
  near(fixedBenefit(2225, { netMargin: -8.1 }).lossReduction, 50);
  assert.equal(fixedBenefit(2225, { netMargin: -3 }).lossReduction, null); // becomes a profit
  assert.equal(calculate(defaultInputs).lossReduction, null);
});

test('never pays back when deployment costs more than the benefit', () => {
  const r = calculate({ ...defaultInputs, annualDeploymentCost: 50000 });
  assert.ok(r.netAnnualBenefit < 0);
  assert.equal(r.paybackMonths, null);
});

test('empty fields count as zero', () => {
  const r = calculate({ ...defaultInputs, pocCostPerPhase: '', annualDeploymentCost: '', deploymentPerStore: '', netMargin: '' });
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

test('stores are spread evenly after the PoC and all go live', () => {
  const stores = (extra) => calculate({ ...defaultInputs, ...extra }).yearOne.map((m) => m.stores);
  assert.deepEqual(stores({}), [0, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40]);
  const many = stores({ numberOfStores: 61 });
  assert.equal(many.at(-1), 61);
  assert.ok(many.slice(2).every((n, i) => n - many[i + 1] >= 6 && n - many[i + 1] <= 7));
  assert.equal(stores({ rolloutMonths: 20 }).at(-1), 20); // half live after year 1
  assert.equal(stores({ numberOfStores: 1 })[2], 1);
});

test('no stores means no payback', () => {
  assert.equal(calculate({ ...defaultInputs, numberOfStores: 0 }).paybackMonths, null);
});
