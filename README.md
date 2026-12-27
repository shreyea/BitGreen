# 🌿 BitGreen
**See the carbon cost of your browsing and AI prompts.**

[![License: MIT](https://img.shields.io/badge/License-MIT-00ff88.svg)](https://opensource.org/licenses/MIT)

Every page you load and every prompt you send runs on real servers, using real electricity and water. BitGreen is a lightweight Chrome extension that estimates that footprint as you browse and puts it in human terms.

## ✨ Features

- **Daily carbon goal.** Today's CO₂ from browsing and AI, against a personal goal you set. The toolbar badge shows today's grams and turns amber, then red, as you approach it.
- **AI prompt tracking.** Counts the prompts you send on ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek, Grok and Mistral. Only a count is kept. Prompt text is never read or stored.
- **Human-scale equivalents.** Distance driven, water used to cool AI servers, smartphone charges, and days of a tree's CO₂ uptake, using US EPA equivalency figures.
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

BitGreen shows estimates built on published figures, not measurements. Every factor and where it comes from:

### Carbon from browsing and AI
| What | Factor used | Source |
|---|---|---|
| Browsing | 0.148 g CO₂ per MB downloaded (cache hits excluded) | [Sustainable Web Design model v4](https://sustainablewebdesign.org/estimating-digital-emissions/), via the Green Web Foundation's [CO2.js](https://github.com/thegreenwebfoundation/co2.js) |
| AI prompt energy | 0.3 Wh per prompt | Between Google's published 0.24 Wh (median Gemini text prompt, 2025) and OpenAI's stated ~0.34 Wh (average ChatGPT query, 2025) |
| Grid intensity | 470 g CO₂ per kWh, so ≈ 0.14 g CO₂ per prompt | Global average electricity carbon intensity ([Ember](https://ember-energy.org/)) |
| AI water | 25 ml per prompt (upper end of 10–25 ml) | [Li et al., "Making AI Less Thirsty"](https://arxiv.org/abs/2304.03271), UC Riverside, 2023 |

### Equivalents (US EPA)
All equivalents come from the [US EPA Greenhouse Gas Equivalencies Calculator](https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references) (page last updated August 4, 2026).

| Card | EPA figure | Used in BitGreen |
|---|---|---|
| 🚗 Distance driven | 3.93 × 10⁻⁴ metric tons CO₂e per mile (average gasoline passenger vehicle) | 393 g/mile ≈ 244 g/km |
| 🔋 Smartphone charges | 1.24 × 10⁻⁵ metric tons CO₂ per smartphone charged | 12.4 g per charge |
| 🌳 Tree days | 0.060 metric tons CO₂ per urban tree planted, per year (seedling grown for 10 years) | 60 kg ÷ 365.25 ≈ 164 g per day |
| 💧 Water | Not an EPA figure: see AI water above | 25 ml × prompts |

### Page scan
| What | Basis | Source |
|---|---|---|
| Rating A+ to F | g CO₂ per visit: A+ ≤ 0.040, A ≤ 0.079, B ≤ 0.145, C ≤ 0.209, D ≤ 0.278, E ≤ 0.359, F above | Sustainable Web Design digital carbon ratings |
| DOM lean / moderate / heavy | > 800 elements = moderate; > 1,400 elements or depth > 32 = heavy | [Google Lighthouse DOM size audit](https://developer.chrome.com/docs/lighthouse/performance/dom-size) |

### BitGreen's own choices
These are product choices, not standards:
- **Daily goal** (default 100 g): a personal target you can change. There is no official daily digital carbon limit.
- **Tab nudge** after 10 active tabs.
- **AI per-prompt figure is a flat average.** BitGreen can't see which model you used. Small models use less; reasoning models, long chats and image or video generation can use 10–100× more.

**Limitations:** browsing bytes come from each response's `Content-Length` header, so streamed responses without one (and WebSocket traffic) aren't counted, and totals lean low. The page scan can't see the size of cross-origin files that don't expose timing data; those results show a "+".

## 🔒 Privacy

BitGreen has no servers, accounts, analytics or ads. All data stays in `chrome.storage.local` on your device and is deleted when you uninstall. See [PRIVACY.md](PRIVACY.md).

**Why the permissions:**
- `webRequest` + access to all sites: to read the size of network responses (never their content).
- `scripting`: to run the page scan on the current tab when you click it, and to start prompt counting in AI tabs that were already open at install.
- `storage`: to save your totals and settings locally.
- `alarms`: to roll over to a new day at midnight.

## ☕ Support

BitGreen is free, open source and ad-free. If it's useful to you, you can [buy me a coffee](https://www.buymeacoffee.com/shreyea).
