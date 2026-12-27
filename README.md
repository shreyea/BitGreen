# 🌿 BitGreen
**See the carbon cost of your browsing and AI prompts.**

[![License: MIT](https://img.shields.io/badge/License-MIT-00ff88.svg)](https://opensource.org/licenses/MIT)

Every page you load and every prompt you send runs on real servers, using real electricity and water. BitGreen is a lightweight Chrome extension that estimates that footprint as you browse and puts it in human terms.

## ✨ Features

- **Daily carbon budget.** Today's CO₂ from browsing and AI, against a budget you set. The toolbar badge shows today's grams and turns amber, then red, as you approach it.
- **AI prompt tracking.** Counts the prompts you send on ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek, Grok and Mistral. Only a count is kept. Prompt text is never read or stored.
- **Human-scale equivalents.** Distance driven, water used to cool AI servers, smartphone charges, and days of a tree's CO₂ uptake.
- **Page footprint scan.** One click rates the current page from A+ to F using the Sustainable Web Design rating, with page weight, request count and DOM complexity.
- **Today and all-time views,** plus 30 days of daily history kept on your device.
- **Tab-load nudge** when you have more than 10 active tabs open.

## 🚀 Install

### From source
```bash
npm install
npm run build
```
Then open `chrome://extensions` (or `edge://extensions`, `brave://extensions`), turn on **Developer mode**, click **Load unpacked**, and select the `dist` folder.

`npm run build` also writes a store-ready zip to `release/`.

### From a release
Download the latest zip from [Releases](https://github.com/shreyea/BitGreen/releases), unzip it, and load the folder with **Load unpacked** as above.

## Methodology

These are estimates built on published averages, not measurements.

| What | Factor | Source |
|---|---|---|
| Browsing | ~0.15 g CO₂ per MB downloaded (cache hits excluded) | Sustainable Web Design model v4, via [CO2.js](https://github.com/thegreenwebfoundation/co2.js) |
| AI prompt energy | ~0.3 Wh per prompt | Google (0.24 Wh, Gemini median, 2025), OpenAI (~0.34 Wh) |
| Grid intensity | 470 g CO₂ per kWh (≈ 0.14 g per prompt) | Ember global electricity review |
| AI water | up to 25 ml per prompt | "Making AI Less Thirsty", UC Riverside (500 ml per 20–50 responses) |
| Car | 170 g CO₂ per km | Average petrol car |
| Phone charge | 8.22 g CO₂ | US EPA greenhouse gas equivalencies |
| Tree | ~60 g CO₂ per day (22 kg/year) | Mature tree average |

**Limitations:** browsing bytes come from the `Content-Length` header, so streamed responses without one aren't counted (figures lean low). The page scan can't see the size of cross-origin files that don't expose timing data (shown as "+").

## 🔒 Privacy

BitGreen has no servers, accounts, analytics or ads. All data stays in `chrome.storage.local` on your device and is deleted when you uninstall. See [PRIVACY.md](PRIVACY.md).

**Why the permissions:**
- `webRequest` + access to all sites: to read the size of network responses (never their content).
- `scripting`: to run the page scan on the current tab when you click it, and to start prompt counting in AI tabs that were already open at install.
- `storage`: to save your totals and settings locally.
- `alarms`: to roll over to a new day at midnight.

## ☕ Support

BitGreen is free, open source and ad-free. If it's useful to you, you can [buy me a coffee](https://www.buymeacoffee.com/shreyea).
