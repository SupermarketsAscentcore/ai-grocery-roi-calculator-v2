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
  // Sales lost to stockouts: 3.9% worldwide average (Gruen, Corsten, Bharadwaj, 2002).
  salesLostToStockouts: 3.9,
  // Share won back: median of three published results (20%, 50%, 63%).
  // McKinsey reports reductions of up to 65% (2022) and up to 80% (2016).
  stockoutRecovery: 50,
  pocCostPerPhase: 75,
  annualDeploymentCost: 200, // central platform, the same for any number of stores
  deploymentPerStore: 2, // placeholder until real pricing is set
  pocMonths: 2,
  rolloutMonths: 10,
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
  const stockoutReduction = 
    sum('grossProfit') * (i.salesLostToStockouts / 100) * (i.stockoutRecovery / 100);

  const totalAnnualBenefit =
    wasteReductionSavings + discountSavings + laborSavings + stockoutReduction;
  const annualDeploymentCost =
    (i.annualDeploymentCost + i.deploymentPerStore * i.numberOfStores) * 1000;
  const netAnnualBenefit = totalAnnualBenefit - annualDeploymentCost;

  const totalPocInvestment = i.pocCostPerPhase * 1000 * POC_PHASES;
  const improvement = ratio(netAnnualBenefit, currentNetProfit);

  // Month by month: the PoC is paid in month 1, then stores go live evenly.
  // A store brings savings and costs its own fee from the month it goes live.
  // The central cost runs from month 1. No savings are counted for PoC stores.
  const pocMonths = Math.max(Math.round(i.pocMonths), 0);
  const rolloutMonths = Math.max(Math.round(i.rolloutMonths), 1);
  const storesLive = (month) => {
    const step = Math.min(Math.max(month - pocMonths, 0), rolloutMonths);
    return Math.max(Math.ceil((i.numberOfStores * step) / rolloutMonths - 1e-9), 0);
  };
  let cumulative = 0;
  const monthly = (month) => {
    const stores = storesLive(month);
    const share = i.numberOfStores > 0 ? stores / i.numberOfStores : 0;
    const savings = (totalAnnualBenefit / 12) * share;
    const deployment = ((i.annualDeploymentCost + i.deploymentPerStore * stores) * 1000) / 12;
    const cost = deployment + (month === 1 ? totalPocInvestment : 0);
    cumulative += savings - cost;
    return { month, stores, isPoc: month <= pocMonths, savings, deployment, cost, cumulative };
  };
  const schedule = Array.from({ length: YEARS * 12 }, (_, index) => monthly(index + 1));
  const yearOne = schedule.slice(0, 12);
  const add = (months, field) => months.reduce((total, month) => total + month[field], 0);

  const yearOneSavings = add(yearOne, 'savings');
  const yearOneDeployment = add(yearOne, 'deployment');
  const yearOneInvestment = totalPocInvestment + yearOneDeployment;
  const roi = ratio(yearOneSavings - yearOneInvestment, yearOneInvestment);

  // First month in which savings so far cover costs so far. null = never pays back.
  let paybackMonths = schedule.find((m) => m.cumulative >= 0)?.month ?? null;
  if (netAnnualBenefit <= 0 || i.numberOfStores <= 0) paybackMonths = null;
  else if (paybackMonths === null && schedule.at(-1).stores >= i.numberOfStores) {
    paybackMonths = YEARS * 12 + Math.ceil(-schedule.at(-1).cumulative / (netAnnualBenefit / 12));
  }

  // PoC is paid up front; each year's net benefit arrives at year end.
  const rate = Math.max(i.discountRate, 0) / 100;
  let fiveYearNPV = -totalPocInvestment;
  for (let year = 1; year <= YEARS; year++) {
    const months = schedule.slice((year - 1) * 12, year * 12);
    fiveYearNPV += (add(months, 'savings') - add(months, 'deployment')) / (1 + rate) ** year;
  }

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
    yearOne,
    yearOneSavings,
    yearOneDeployment,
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
