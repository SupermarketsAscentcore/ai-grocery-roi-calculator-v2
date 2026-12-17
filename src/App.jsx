import { useEffect, useState } from 'react';
import { Calculator, Clock, DollarSign, Globe, Target, TrendingUp } from 'lucide-react';
import { calculate, categoryKeys, defaultCategories, defaultInputs } from './calculate.js';
import { OTHER, countryCodes, countryForCurrency, suggestedRate } from './countries.js';
import { formatCurrency, formatPercent, markets } from './format.js';
import { translations } from './translations.js';

const fieldStyles = {
  gray: ['text-gray-600', 'border-gray-300 focus:ring-blue-500'],
  blue: ['text-blue-700', 'border-blue-300 focus:ring-blue-500'],
  green: ['text-green-700', 'border-green-300 focus:ring-green-500'],
};

function Field({ label, tone = 'gray', ...input }) {
  const [labelStyle, inputStyle] = fieldStyles[tone];
  return (
    <label className={`flex flex-col justify-between text-sm font-medium ${labelStyle}`}>
      <span className="mb-1">{label}</span>
      <input
        type="number"
        className={`w-full rounded-md border bg-white px-3 py-2 text-base font-normal text-gray-900 focus:outline-none focus:ring-2 ${inputStyle}`}
        {...input}
      />
    </label>
  );
}

function Row({ label, value, className = '', labelClass = '', valueClass = 'font-semibold' }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className={`whitespace-nowrap ${valueClass}`}>{value}</span>
    </div>
  );
}

function Stat({ label, value, valueClass = 'text-gray-800' }) {
  return (
    <div>
      <span className="text-gray-600">{label}</span>
      <div className={`font-semibold ${valueClass}`}>{value}</div>
    </div>
  );
}

const categoryFields = ['share', 'cost', 'waste', 'returned', 'lastDays', 'discount'];
const lossFields = ['wasteLoss', 'discountLoss', 'totalLoss'];
const categoryGrid = 'gap-3 lg:grid-cols-[1.4fr_repeat(6,1fr)_repeat(3,1fr)]';

function LossCell({ label, value, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-2 last:col-span-2 lg:block lg:text-right lg:last:col-span-1">
      <span className="text-xs font-normal text-gray-600 lg:hidden">{label}</span>
      <span className={strong ? 'font-bold text-red-700' : 'text-red-700'}>{value}</span>
    </div>
  );
}

// Optional starting figures for one customer, set only in private copies of the page.
const preset = globalThis.CALCULATOR_PRESET ?? {};

const selectStyle = 'rounded border border-blue-500 bg-blue-700 px-2 py-1 text-sm text-white';

export default function App() {
  const [language, setLanguage] = useState('en');
  const [currency, setCurrency] = useState('USD');
  const [country, setCountry] = useState(preset.country ?? 'US');
  const [inputs, setInputs] = useState({ ...defaultInputs, ...preset.inputs });
  const [categories, setCategories] = useState(preset.categories ?? defaultCategories);

  const t = translations[language];
  const r = calculate(inputs, categories);
  const money = (value) => formatCurrency(value, currency, language);
  const percent = (value) => formatPercent(value, t.notAvailable);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.title;
  }, [language, t]);

  // Choosing a country fills in its suggested rate; "Other" keeps the current one.
  const changeCountry = (next) => {
    if (next === country) return;
    setCountry(next);
    if (next !== OTHER) setInputs((prev) => ({ ...prev, discountRate: suggestedRate(next) }));
  };

  const changeCurrency = (next, lang = language) => {
    setCurrency(next);
    changeCountry(countryForCurrency(next, lang, country));
  };

  const changeLanguage = (next) => {
    setLanguage(next);
    changeCurrency(markets[next].defaultCurrency, next);
  };

  const countryNames = new Intl.DisplayNames([language], { type: 'region' });
  const npvLabel = `${t.fiveYearNPV.replace(':', '')} (${Math.max(parseFloat(inputs.discountRate) || 0, 0)}%):`;

  const bind = (name) => ({
    name,
    value: inputs[name],
    onChange: (e) => setInputs((prev) => ({ ...prev, [name]: e.target.value })),
  });

  // A percentage has no meaning when current profit is zero or negative, so show the amount.
  const cutsLoss = r.lossReduction !== null;
  const profitIncrease = cutsLoss
    ? percent(r.lossReduction)
    : r.netProfitImprovement === null
      ? money(r.netAnnualBenefit)
      : percent(r.netProfitImprovement);

  const improvementText = cutsLoss
    ? t.lossReductionText
    : r.currentNetProfit < 0 && r.newNetProfit > 0
      ? t.lossToProfitText
      : t.profitIncreaseText;
  const improvement = improvementText
    .replace('{value}', () => profitIncrease)
    .replace('{loss}', () => money(-r.currentNetProfit))
    .replace('{profit}', () => money(r.newNetProfit));

  const bindCategory = (key, name) => ({
    'aria-label': `${t[key]}: ${t[name]}`,
    value: categories[key][name],
    onChange: (e) =>
      setCategories((prev) => ({ ...prev, [key]: { ...prev[key], [name]: e.target.value } })),
  });

  const paysBack = r.paybackMonths !== null;
  const paybackText = paysBack
    ? `${r.paybackMonths} ${r.paybackMonths === 1 ? t.month : t.months}`
    : t.notAvailable;

  const summary = paysBack
    ? t.executiveSummaryText
        .replace('{investment}', () => money(r.yearOneInvestment))
        .replace('{benefit}', () => money(r.netAnnualBenefit))
        .replace('{improvement}', () => improvement)
        .replace('{payback}', () => paybackText)
    : t.noPaybackText;

  return (
    <div className="mx-auto min-h-screen max-w-7xl p-3 sm:p-6">
      <main className="overflow-hidden rounded-lg bg-white shadow-lg">
        <header className="flex flex-wrap items-center justify-between gap-4 bg-blue-600 p-6 text-white">
          <div className="flex items-center gap-3">
            <Calculator className="h-8 w-8 shrink-0" />
            <div>
              <h1 className="text-2xl font-bold">{t.title}</h1>
              <p className="text-blue-100">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              <select
                aria-label="Language"
                className={selectStyle}
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
              >
                {Object.entries(markets).map(([code, { label }]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              <select
                aria-label="Currency"
                className={selectStyle}
                value={currency}
                onChange={(e) => changeCurrency(e.target.value)}
              >
                {markets[language].currencies.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
          </div>
        </header>

        <div className="space-y-6 p-4 pb-0 sm:p-6 sm:pb-0">
          <section className="rounded-lg bg-gray-50 p-4">
            <h2 className="mb-3 text-lg font-semibold text-gray-700">{t.companyProfile}</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Field label={`${t.annualGrossRevenue} (M)`} step="1" min="0" {...bind('grossRevenue')} />
              <Field label={t.currentNetMargin} step="0.1" {...bind('netMargin')} />
              <Field label={t.perishablesPercent} step="1" min="0" max="100" {...bind('perishablePercentage')} />
              <Field label={t.numberOfStores} step="1" min="1" {...bind('numberOfStores')} />
            </div>
          </section>

          <section className="rounded-lg bg-red-50 p-4">
            <h2 className="mb-1 text-lg font-semibold text-red-900">{t.lossesByCategory}</h2>
            <p className="mb-4 text-sm text-red-900/80">{t.typicalNote}</p>

            <div className={`${categoryGrid} hidden items-end border-b border-red-200 pb-2 text-xs font-medium text-red-900 lg:grid`}>
              <span>{t.category}</span>
              {categoryFields.map((name) => <span key={name}>{t[name]}</span>)}
              {lossFields.map((name) => <span key={name} className="text-right">{t[name]}</span>)}
            </div>

            {categoryKeys.map((key) => (
              <div key={key} className={`${categoryGrid} grid grid-cols-2 items-end border-b border-red-200 py-3 lg:items-center`}>
                <h3 className="col-span-2 font-semibold text-gray-800 lg:col-span-1 lg:text-sm">{t[key]}</h3>
                {categoryFields.map((name) => (
                  <div key={name}>
                    <span aria-hidden="true" className="mb-1 block text-xs text-gray-600 lg:hidden">{t[name]}</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step={name === 'waste' || name === 'lastDays' ? '0.1' : '1'}
                      className="w-full rounded-md border border-red-200 bg-white px-2 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-400"
                      {...bindCategory(key, name)}
                    />
                  </div>
                ))}
                {lossFields.map((name) => (
                  <LossCell key={name} label={t[name]} value={money(r.categories[key][name])} strong={name === 'totalLoss'} />
                ))}
              </div>
            ))}

            <div className={`${categoryGrid} grid grid-cols-2 items-center pt-3 font-semibold text-red-900`}>
              <span className="col-span-2 lg:col-span-7">{t.total}</span>
              {lossFields.map((name) => (
                <LossCell key={name} label={t[name]} value={money(r[name])} strong />
              ))}
            </div>

            {r.hiddenLoss > 0 && (
              <p className="mt-3 text-sm text-red-900">{t.hiddenNote.replace('{value}', () => money(r.hiddenLoss))}</p>
            )}

            {Math.abs(r.shareTotal - 100) > 0.05 && (
              <p role="status" className="mt-3 rounded bg-red-100 p-2 text-sm font-semibold text-red-800">
                {t.shareWarning.replace('{total}', () => String(Math.round(r.shareTotal * 10) / 10))}
              </p>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-2">
          <section className="space-y-6">
            <h2 className="border-b pb-2 text-xl font-semibold text-gray-800">{t.customerInputs}</h2>

            <div className="rounded-lg bg-blue-50 p-4">
              <h3 className="mb-3 font-semibold text-blue-800">{t.aiImpactProjections}</h3>
              <div className="grid grid-cols-2 gap-4">
                <Field tone="blue" label={t.wasteReduction} step="1" min="0" max="100" {...bind('wasteReductionRate')} />
                <Field tone="blue" label={t.targetDiscount} step="1" min="0" max="100" {...bind('targetDiscount')} />
                <Field tone="blue" label={t.supplierRecovery} step="5" min="0" max="100" {...bind('supplierRecovery')} />
                <Field tone="blue" label={`${t.laborSavingsPerStore} (K)`} step="1" {...bind('laborSavingsPerStore')} />
                <Field tone="blue" label={t.salesLostToStockouts} step="0.1" min="0" max="100" {...bind('salesLostToStockouts')} />
                <Field tone="blue" label={t.stockoutRecovery} step="5" min="0" max="100" {...bind('stockoutRecovery')} />
              </div>
              <p className="mt-3 text-xs text-blue-700">{t.stockoutNote}</p>
            </div>

            <div className="rounded-lg bg-green-50 p-4">
              <h3 className="mb-3 font-semibold text-green-800">{t.investmentParameters}</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Field tone="green" label={`${t.pocCostPerPhase} (K)`} step="5" min="0" {...bind('pocCostPerPhase')} />
                </div>
                <Field tone="green" label={`${t.annualDeployment} (K)`} step="10" min="0" {...bind('annualDeploymentCost')} />
                <Field tone="green" label={`${t.deploymentPerStore} (K)`} step="0.5" min="0" {...bind('deploymentPerStore')} />
                <Field tone="green" label={t.pocMonths} step="1" min="0" {...bind('pocMonths')} />
                <Field tone="green" label={t.rolloutMonths} step="1" min="1" {...bind('rolloutMonths')} />
                <label className="flex flex-col justify-between text-sm font-medium text-green-700">
                  <span className="mb-1">{t.country}</span>
                  <select
                    className="h-[42px] w-full rounded-md border border-green-300 bg-white px-3 text-base font-normal text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                    value={country}
                    onChange={(e) => changeCountry(e.target.value)}
                  >
                    {countryCodes
                      .map((code) => [code, countryNames.of(code)])
                      .sort((a, b) => a[1].localeCompare(b[1], language))
                      .map(([code, name]) => (
                        <option key={code} value={code}>{name}</option>
                      ))}
                    <option value={OTHER}>{t.otherCountry}</option>
                  </select>
                </label>
                <Field tone="green" label={t.discountRate} step="0.1" min="0" {...bind('discountRate')} />
              </div>
              {country !== OTHER && <p className="mt-3 text-xs text-green-700">{t.discountRateHint}</p>}
            </div>

            <div className="rounded-lg bg-gray-100 p-4">
              <h3 className="mb-3 font-semibold text-gray-700">{t.currentFinancialProfile}</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <Stat label={t.annualRevenue} value={money(r.grossRevenueValue)} />
                <Stat label={t.currentNetProfit} value={money(r.currentNetProfit)} />
                <Stat label={t.perishableRevenue} value={money(r.perishableRevenue)} />
                <Stat label={t.annualFoodWaste} value={money(r.totalLoss)} valueClass="text-red-600" />
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <h2 className="border-b pb-2 text-xl font-semibold text-gray-800">{t.financialImpact}</h2>

            <div className="rounded-lg bg-green-50 p-4 text-green-800">
              <h3 className="mb-3 flex items-center gap-2 font-semibold">
                <TrendingUp className="h-5 w-5" />
                {t.annualBenefitsBreakdown}
              </h3>
              <div className="space-y-3">
                {[
                  [t.wasteNow, r.wasteReductionSavings],
                  [t.discountSavings, r.discountSavings],
                  [t.laborEfficiency, r.laborSavings],
                  [t.stockoutProfit, r.stockoutReduction],
                ].map(([label, value]) => (
                  <Row key={label} label={label} value={money(value)} labelClass="text-sm text-green-700" />
                ))}
                <hr className="border-green-200" />
                <Row label={t.totalAnnualBenefit} value={money(r.totalAnnualBenefit)} labelClass="font-semibold" valueClass="text-lg font-bold" />
                <Row label={t.lessAnnualDeployment} value={money(-r.annualDeploymentCost)} labelClass="text-sm text-green-700" valueClass="text-green-700" />
                <Row label={t.netAnnualBenefit} value={money(r.netAnnualBenefit)} className="rounded bg-green-100 p-2" labelClass="font-bold" valueClass="text-xl font-bold" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg bg-blue-50 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Clock className="h-5 w-5 shrink-0 text-blue-600" />
                  <h3 className="font-semibold text-blue-800">{t.paybackPeriod}</h3>
                </div>
                <div className="text-2xl font-bold text-blue-600">{paybackText}</div>
              </div>
              <div className="rounded-lg bg-purple-50 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Target className="h-5 w-5 shrink-0 text-purple-600" />
                  <h3 className="font-semibold text-purple-800">{t.year1ROI}</h3>
                </div>
                <div className="text-2xl font-bold text-purple-600">{percent(r.roiYear1)}</div>
              </div>
            </div>

            <div className="rounded-lg border-2 border-yellow-200 bg-yellow-50 p-4 text-yellow-800">
              <h3 className="mb-3 flex items-center gap-2 font-semibold">
                <DollarSign className="h-5 w-5" />
                {t.profitTransformation}
              </h3>
              <div className="space-y-2">
                <Row label={t.currentAnnualNetProfit} value={money(r.currentNetProfit)} labelClass="text-yellow-700" />
                <Row label={t.newAnnualNetProfit} value={money(r.newNetProfit)} labelClass="text-yellow-700" />
                <Row label={cutsLoss ? t.netLossReduction : t.netProfitIncrease} value={profitIncrease} className="rounded bg-yellow-100 p-2 font-bold" valueClass="" />
              </div>
            </div>

            <div className="rounded-lg bg-indigo-50 p-4">
              <h3 className="mb-3 font-semibold text-indigo-800">{t.investmentSummary}</h3>
              <div className="space-y-2 text-sm">
                <Row label={t.totalPocInvestment} value={money(r.totalPocInvestment)} labelClass="text-indigo-700" />
                <Row label={t.yearOneDeployment} value={money(r.yearOneDeployment)} labelClass="text-indigo-700" />
                <Row label={t.yearOneInvestment} value={money(r.yearOneInvestment)} className="border-t border-indigo-200 pt-2" labelClass="font-semibold text-indigo-800" valueClass="font-bold text-indigo-800" />
                <Row label={npvLabel} value={money(r.fiveYearNPV)} labelClass="text-indigo-700" valueClass="font-bold text-indigo-800" />
              </div>
            </div>
          </section>
        </div>

        <section className="p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="rounded-lg bg-blue-50 p-4">
            <h2 className="mb-1 text-lg font-semibold text-blue-900">{t.rolloutPlan}</h2>
            <p className="mb-3 text-sm text-blue-900/80">{t.rolloutNote}</p>
            <table className="w-full text-right text-xs tabular-nums text-gray-800 sm:text-sm">
              <thead>
                <tr className="border-b border-blue-200 align-bottom text-blue-900">
                  <th className="py-2 text-left font-semibold">{t.monthLabel}</th>
                  <th className="py-2 pl-2 font-semibold">{t.storesLive}</th>
                  <th className="py-2 pl-2 font-semibold">{t.savings}</th>
                  <th className="py-2 pl-2 font-semibold">{t.costs}</th>
                  <th className="py-2 pl-2 font-semibold">{t.cumulative}</th>
                </tr>
              </thead>
              <tbody>
                {r.yearOne.map((m) => (
                  <tr key={m.month} className="border-b border-blue-100">
                    <td className="py-1.5 text-left">{m.month}</td>
                    <td className="py-1.5 pl-2">{m.isPoc ? 'PoC' : m.stores}</td>
                    <td className="py-1.5 pl-2">{money(m.savings)}</td>
                    <td className="py-1.5 pl-2">{money(m.cost)}</td>
                    <td className={`py-1.5 pl-2 font-semibold ${m.cumulative < 0 ? 'text-red-700' : 'text-green-700'}`}>{money(m.cumulative)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-blue-900">
                  <td className="pt-2 text-left">{t.yearOneTotal}</td>
                  <td className="pt-2 pl-2">{r.yearOne.at(-1).stores}</td>
                  <td className="pt-2 pl-2">{money(r.yearOneSavings)}</td>
                  <td className="pt-2 pl-2">{money(r.yearOneInvestment)}</td>
                  <td className="pt-2 pl-2">{money(r.yearOneSavings - r.yearOneInvestment)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <footer className="border-t bg-gray-100 p-6 text-center">
          <h2 className="mb-2 text-lg font-semibold text-gray-800">{t.executiveSummary}</h2>
          <p className="mx-auto max-w-4xl text-gray-600">{summary}</p>
        </footer>
      </main>
    </div>
  );
}
