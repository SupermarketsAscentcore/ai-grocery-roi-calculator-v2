# AI Grocery ROI Calculator

Multi-language, multi-currency sales calculator showing the return on AI-powered perishables management for grocery stores.

- Languages: English, Spanish, Portuguese
- Currencies: USD, EUR, MXN, PAB, ARS, BRL (changes the display format only, amounts are not converted)

## Deploy to GitHub Pages

1. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`. The workflow tests, builds and publishes the site.

It works under any repository name, with no configuration to edit.

## Run locally

Requires Node.js 22.12 or newer.

```sh
npm install
npm run dev
npm test
```

## Where things are

| File | Contents |
| --- | --- |
| `src/calculate.js` | Default inputs and all formulas |
| `src/countries.js` | Countries and suggested discount rates |
| `src/translations.js` | Text in each language |
| `src/format.js` | Currencies, languages and number formatting |
| `src/App.jsx` | Page layout |

## Year 1 investment, ROI and payback

- Year 1 investment = PoC (2 phases) + annual deployment.
- Year 1 ROI = (total annual benefit - year 1 investment) / year 1 investment.
- Payback counts the PoC plus deployment, paid at the start of each year.

## 5-year NPV and discount rate

Choosing a country fills in a suggested discount rate, which can be overwritten. Choosing a local currency also selects a matching country. NPV is the discounted net benefit of years 1 to 5 minus the PoC investment.

Suggested rates are US dollar rates: the US risk-free rate plus each country's equity risk premium from Damodaran (NYU Stern), January 2026. They live in `src/countries.js` and should be reviewed yearly.
