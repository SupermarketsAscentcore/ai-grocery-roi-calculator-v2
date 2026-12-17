import { suggestedRate } from './countries.js';

// All ROI maths lives here. Percentages are entered as whole numbers (35 = 35%).
// grossRevenue is in millions; labor, PoC and deployment costs are in thousands.

// Typical values, meant to be corrected with the customer's own figures.
//   waste:    share of category sales thrown away. Dutch supermarkets, 2020
//             (Vollebregt, cited in sciencedirect.com/science/article/pii/S0925527325003093).
//             "other" uses the bread and pastry figure.
//   lastDays: share of sales still unsold close to expiry. Twice the waste: in Danish
//             retail at least half of surplus food is discarded (Jensen, 2025).
//   share:    split of perishable sales, from older US department averages.
//   cost, discount and returned are assumptions with no published source.
//   returned: share of the waste that suppliers take back. Suppliers add it to their
//             prices, so it is still a cost to the store, only a hidden one.
export const categoryKeys = ['produce', 'meat', 'dairy', 'other'];

export const defaultCategories = {
  produce: { share: 24, cost: 60, waste: 2.7, lastDays: 5.4, discount: 30, returned: 0 },
  meat: { share: 38, cost: 60, waste: 2.9, lastDays: 5.8, discount: 30, returned: 50 },
  dairy: { share: 19, cost: 60, waste: 1.4, lastDays: 2.8, discount: 30, returned: 50 },
  other: { share: 19, cost: 60, waste: 7.7, lastDays: 15.4, discount: 30, returned: 50 },
};

export const defaultInputs = {
  grossRevenue: 800,
  netMargin: 3,
  perishablePercentage: 60,
  numberOfStores: 40,
  wasteReductionRate: 21,
  targetDiscount: 30,
  supplierRecovery: 50,
  laborSavingsPerStore: 25,
  stockoutReductionRate: 2,
  pocCostPerPhase: 75,
  annualDeploymentCost: 200, // central platform, the same for any number of stores
  deploymentPerStore: 2, // placeholder until real pricing is set
  discountRate: suggestedRate('US'),
};

const POC_PHASES = 2;
const YEARS = 5;

// Fields hold the typed text, so an empty box counts as 0.
const toNumbers = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, parseFloat(value) || 0]));

// Returns null when a ratio has no meaningful value (shown as N/A).
const ratio = (a, b) => (b > 0 ? a / b : null);

function categoryResult(raw, perishableRevenue, { wasteReductionRate, targetDiscount, supplierRecovery }) {
  const c = toNumbers(raw);
  const sales = perishableRevenue * (c.share / 100);
  const thrownAway = sales * (c.waste / 100); // at full selling price
  const soldDiscounted = sales * (Math.max(c.lastDays - c.waste, 0) / 100); // at full selling price

  // Today's losses: goods thrown away at cost, plus the price cut on what is sold off.
  const wasteLoss = thrownAway * (c.cost / 100);
  const discountLoss = soldDiscounted * (c.discount / 100);

  // Improvement: some waste is sold at a discount instead. The goods are already
  // bought, so whatever they sell for is a gain. Discounts never get deeper than today.
  const newDiscount = Math.min(c.discount, targetDiscount) / 100;
  const wasteAvoided = thrownAway * (wasteReductionRate / 100);
  const returned = Math.min(c.returned, 100) / 100;
  // Goods the supplier would have taken back: the store earns the discounted price but
  // gives up the supplier's credit (the cost). It gains the rest only as far as lower
  // returns are negotiated into lower prices. If selling earns less, it keeps returning.
  const cost = c.cost / 100;
  const gainPerReturned = Math.max(1 - newDiscount - cost + cost * (supplierRecovery / 100), 0);
  const wasteSavings =
    wasteAvoided * (1 - returned) * (1 - newDiscount) + wasteAvoided * returned * gainPerReturned;
  const discountSavings = soldDiscounted * (c.discount / 100 - newDiscount);

  return {
    wasteLoss,
    hiddenLoss: wasteLoss * returned,
    discountLoss,
    totalLoss: wasteLoss + discountLoss,
    wasteSavings,
    discountSavings,
    grossProfit: sales * (1 - c.cost / 100),
  };
}

export function calculate(rawInputs, rawCategories = defaultCategories) {
  const i = toNumbers(rawInputs);

  const grossRevenueValue = i.grossRevenue * 1_000_000;
  const currentNetProfit = grossRevenueValue * (i.netMargin / 100);
  const perishableRevenue = grossRevenueValue * (i.perishablePercentage / 100);

  const categories = Object.fromEntries(
    categoryKeys.map((key) => [
      key,
      categoryResult(rawCategories[key], perishableRevenue, i),
    ]),
  );
  const sum = (field) => categoryKeys.reduce((total, key) => total + categories[key][field], 0);
  const shareTotal = categoryKeys.reduce(
    (total, key) => total + (parseFloat(rawCategories[key].share) || 0),
    0,
  );

  const wasteLoss = sum('wasteLoss');
  const discountLoss = sum('discountLoss');
  const wasteReductionSavings = sum('wasteSavings');
  const discountSavings = sum('discountSavings');
  const laborSavings = i.laborSavingsPerStore * 1000 * i.numberOfStores;
  // Recovered sales count as gross profit, not as full sales value.
  const stockoutReduction = sum('grossProfit') * (i.stockoutReductionRate / 100);

  const totalAnnualBenefit =
    wasteReductionSavings + discountSavings + laborSavings + stockoutReduction;
  const annualDeploymentCost =
    (i.annualDeploymentCost + i.deploymentPerStore * i.numberOfStores) * 1000;
  const netAnnualBenefit = totalAnnualBenefit - annualDeploymentCost;

  const totalPocInvestment = i.pocCostPerPhase * 1000 * POC_PHASES;
  // Everything the customer spends in the first year: PoC plus deployment.
  const yearOneInvestment = totalPocInvestment + annualDeploymentCost;
  const roi = ratio(totalAnnualBenefit - yearOneInvestment, yearOneInvestment);
  const improvement = ratio(netAnnualBenefit, currentNetProfit);

  // Payback: PoC is paid at the start, deployment at the start of every year.
  // It falls in the first year whose running benefit covers all costs so far.
  let paybackMonths = null; // null = never pays back
  if (netAnnualBenefit > 0) {
    const paybackYear = Math.max(1, Math.ceil(totalPocInvestment / netAnnualBenefit));
    const costsToDate = totalPocInvestment + annualDeploymentCost * paybackYear;
    paybackMonths = costsToDate / (totalAnnualBenefit / 12);
  }

  // PoC is paid up front; each year's net benefit (already after deployment
  // cost) arrives at year end and is discounted back to today.
  const rate = Math.max(i.discountRate, 0) / 100;
  let fiveYearNPV = -totalPocInvestment;
  for (let year = 1; year <= YEARS; year++) fiveYearNPV += netAnnualBenefit / (1 + rate) ** year;

  return {
    grossRevenueValue,
    currentNetProfit,
    perishableRevenue,
    categories,
    shareTotal,
    hiddenLoss: sum('hiddenLoss'),
    wasteLoss,
    discountLoss,
    totalLoss: wasteLoss + discountLoss,
    wasteReductionSavings,
    discountSavings,
    laborSavings,
    stockoutReduction,
    totalAnnualBenefit,
    annualDeploymentCost,
    netAnnualBenefit,
    totalPocInvestment,
    yearOneInvestment,
    paybackMonths,
    roiYear1: roi === null ? null : roi * 100,
    // Share of a current loss that is removed; null when there is no loss,
    // or when the loss is not reduced or is fully turned into a profit.
    lossReduction:
      currentNetProfit < 0 && netAnnualBenefit > 0 && currentNetProfit + netAnnualBenefit < 0
        ? (netAnnualBenefit / -currentNetProfit) * 100
        : null,
    netProfitImprovement: improvement === null ? null : improvement * 100,
    newNetProfit: currentNetProfit + netAnnualBenefit,
    fiveYearNPV,
  };
}
