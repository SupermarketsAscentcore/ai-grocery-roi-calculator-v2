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

## Losses by category

Each category has its share of perishable sales, cost of goods, share thrown away, share still unsold near expiry, and current discount. All are prefilled with typical values (sources in `src/calculate.js`).

- Waste loss = goods thrown away, valued at cost.
- Discount loss = price cut on goods sold off near expiry.
- Goods taken back by suppliers still count as a loss, because suppliers add them to their prices. They produce savings only through the discounted sale and the share won back in lower prices.
- Savings = part of the waste sold at a discount instead, plus smaller discounts.
- Stockout recovery = sales lost to stockouts x share recovered, counted as gross profit, not sales. Sources are in `src/calculate.js`.

## Year 1 investment, ROI and payback

- Annual deployment = central cost + cost per store x number of stores.
- Rollout: after the PoC, stores are spread evenly over the rollout months. Each brings savings and its per-store cost from the month it goes live.
- Year 1 investment = PoC (2 phases) + Year 1 deployment.
- Year 1 ROI = (Year 1 savings - Year 1 investment) / Year 1 investment.
- Payback = first month in which total savings cover total costs.

## 5-year NPV and discount rate

Choosing a country fills in a suggested discount rate, which can be overwritten. Choosing a local currency also selects a matching country. NPV is the discounted net benefit of years 1 to 5 minus the PoC investment.

Suggested rates are US dollar rates: the US risk-free rate plus each country's equity risk premium from Damodaran (NYU Stern), January 2026. They live in `src/countries.js` and should be reviewed yearly.
