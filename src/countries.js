// Suggested discount rates. The user can overwrite them on the page.
//
// rate = US dollar risk-free rate (3.95%) + the country's equity risk premium
//   Risk-free: 10-year US Treasury on 31 Dec 2025 (4.18%) minus US default spread (0.23%)
//   Premiums:  Damodaran, NYU Stern, 5 January 2026
//   https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/ctryprem.html
// These are US dollar rates. Update them when Damodaran publishes new figures.
const RISK_FREE = 3.95;

const equityRiskPremium = {
  US: 4.46,
  AR: 13.94,
  BR: 7.47,
  ES: 5.78,
  IT: 6.69,
  MX: 6.69,
  PA: 7.08,
  PT: 5.78,
};

const currencyOf = { US: 'USD', AR: 'ARS', BR: 'BRL', ES: 'EUR', IT: 'EUR', MX: 'MXN', PA: 'PAB', PT: 'EUR' };

export const OTHER = 'other';
export const countryCodes = Object.keys(equityRiskPremium);

export const suggestedRate = (country) =>
  Math.round((RISK_FREE + equityRiskPremium[country]) * 10) / 10;

// Picks a country to match a newly chosen currency. Dollars are used everywhere,
// so choosing USD keeps the current country.
export function countryForCurrency(currency, language, current) {
  if (currency === 'USD' || currencyOf[current] === currency) return current;
  if (currency === 'EUR') return language === 'pt' ? 'PT' : 'ES';
  return countryCodes.find((code) => currencyOf[code] === currency) ?? current;
}
