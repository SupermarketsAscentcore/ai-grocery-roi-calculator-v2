// All ROI maths lives here. Percentages are entered as whole numbers (35 = 35%).
// grossRevenue is in millions; labor, PoC and deployment costs are in thousands.

import { suggestedRate } from './countries.js';

export const defaultInputs = {
  grossRevenue: 50,
  netMargin: 3,
  perishablePercentage: 60,
  currentWasteRate: 10,
  numberOfStores: 5,
  wasteReductionRate: 35,
  marginImprovementRate: 1.5,
  laborSavingsPerStore: 25,
  stockoutReductionRate: 2,
  pocCostPerPhase: 75,
  annualDeploymentCost: 200,
  discountRate: suggestedRate('US'),
};

const POC_PHASES = 2;
const YEARS = 5;

// Returns null when a ratio has no meaningful value (shown as N/A).
const ratio = (a, b) => (b > 0 ? a / b : null);

export function calculate(rawInputs) {
  // Fields hold the typed text, so an empty box counts as 0.
  const i = Object.fromEntries(
    Object.entries(rawInputs).map(([key, value]) => [key, parseFloat(value) || 0]),
  );

  const grossRevenueValue = i.grossRevenue * 1_000_000;
  const currentNetProfit = grossRevenueValue * (i.netMargin / 100);
  const perishableRevenue = grossRevenueValue * (i.perishablePercentage / 100);
  const currentWasteValue = perishableRevenue * (i.currentWasteRate / 100);

  const wasteReductionSavings = currentWasteValue * (i.wasteReductionRate / 100);
  const marginImprovement = perishableRevenue * (i.marginImprovementRate / 100);
  const laborSavings = i.laborSavingsPerStore * 1000 * i.numberOfStores;
  const stockoutReduction = perishableRevenue * (i.stockoutReductionRate / 100);

  const totalAnnualBenefit =
    wasteReductionSavings + marginImprovement + laborSavings + stockoutReduction;
  const annualDeploymentCost = i.annualDeploymentCost * 1000;
  const netAnnualBenefit = totalAnnualBenefit - annualDeploymentCost;

  const totalPocInvestment = i.pocCostPerPhase * 1000 * POC_PHASES;
  const roi = ratio(netAnnualBenefit, totalPocInvestment);
  const improvement = ratio(netAnnualBenefit, currentNetProfit);

  // PoC is paid up front; each year's net benefit (already after deployment
  // cost) arrives at year end and is discounted back to today.
  const rate = Math.max(i.discountRate, 0) / 100;
  let fiveYearNPV = -totalPocInvestment;
  for (let year = 1; year <= YEARS; year++) fiveYearNPV += netAnnualBenefit / (1 + rate) ** year;

  return {
    grossRevenueValue,
    currentNetProfit,
    perishableRevenue,
    currentWasteValue,
    wasteReductionSavings,
    marginImprovement,
    laborSavings,
    stockoutReduction,
    totalAnnualBenefit,
    annualDeploymentCost,
    netAnnualBenefit,
    totalPocInvestment,
    // null = the investment never pays back
    paybackMonths: ratio(totalPocInvestment, netAnnualBenefit / 12),
    roiYear1: roi === null ? null : roi * 100,
    netProfitImprovement: improvement === null ? null : improvement * 100,
    newNetProfit: currentNetProfit + netAnnualBenefit,
    fiveYearNPV,
  };
}
