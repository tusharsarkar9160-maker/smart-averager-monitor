# Smart Averager Monitor

A mobile-first React dashboard for tracking NSE-listed stocks against a user-defined 52-week-high / cumulative-average rule set.

## Features

- Add and remove NSE ticker symbols (the app appends `.NS` for Yahoo Finance).
- Requests approximately one year of daily Yahoo Finance chart data.
- Finds the date with the highest daily high in the returned period.
- Calculates the running cumulative average of closing prices from that date onward.
- Counts consecutive increases in that cumulative average, working backward from the latest available session.
- Displays WAIT, WATCHING, BUY / AVERAGE OUT, or HOLD / AVOID tracking labels based on the dashboard thresholds.
- Saves the watchlist in the current browser/device using localStorage.
- Responsive layout and installable web-app manifest for Android.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm run preview
```

## Deploy to Vercel

1. Import this GitHub repository into Vercel.
2. Keep the framework preset as **Vite**.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Deploy. Vercel will provide a public HTTPS URL.
5. Open that URL in Chrome on the Android phone, tap the three-dot menu, then choose **Install app** or **Add to Home screen**.

## Data and calculation notes

- The app uses Yahoo Finance's chart endpoint through the public AllOrigins CORS proxy. Both are external services; requests may be delayed, rate-limited, blocked, or unavailable. A public proxy is not a production-grade data service.
- The 52-week high is the maximum **daily high** among rows returned for the one-year request. It may differ from an official exchange-calculated value due to data coverage, corporate actions, or provider adjustments.
- The cumulative average is the arithmetic mean of daily closing prices beginning with the date of that highest daily high. It is not a moving average.
- A consecutive rise is counted when the latest cumulative average is greater than the previous session's cumulative average; counting stops at the first non-increase.
- Recovery needed is calculated as `(52-week high - latest close) / latest close × 100`, floored at zero.
- Watchlists are stored locally per browser/device and do not sync between devices.

## Important disclaimer

For educational and informational use only. The dashboard labels are user-defined indicators and are not investment recommendations or a promise of future performance. Verify market data independently and consult an appropriately qualified professional before making investment decisions.
