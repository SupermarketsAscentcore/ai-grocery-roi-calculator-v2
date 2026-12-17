export const currencies = {
  USD: { symbol: '$', position: 'before' },
  EUR: { symbol: '€', position: 'after' },
  MXN: { symbol: '$', position: 'before' },
  PAB: { symbol: 'B/.', position: 'before' },
  ARS: { symbol: '$', position: 'before' },
  BRL: { symbol: 'R$', position: 'before' },
};

// Languages, the currencies offered for each, and the one selected by default.
export const markets = {
  en: { label: 'English', currencies: ['USD'], defaultCurrency: 'USD' },
  es: { label: 'Español', currencies: ['EUR', 'USD', 'MXN', 'PAB', 'ARS'], defaultCurrency: 'USD' },
  pt: { label: 'Português', currencies: ['BRL', 'USD', 'EUR'], defaultCurrency: 'BRL' },
};

export function formatCurrency(value, currency, language) {
  const { symbol, position } = currencies[currency];
  const abs = Math.abs(value);
  const [divisor, digits, suffix] =
    abs >= 1_000_000 ? [1_000_000, 1, 'M'] : abs >= 1000 ? [1000, 0, 'K'] : [1, 0, ''];
  const number =
    (abs / divisor).toLocaleString(language, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }) + suffix;
  const sign = value < 0 ? '-' : '';
  return position === 'before' ? `${sign}${symbol}${number}` : `${sign}${number}${symbol}`;
}

export const formatPercent = (value, fallback) =>
  value === null ? fallback : `${value.toFixed(1)}%`;
