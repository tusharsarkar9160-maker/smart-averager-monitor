export default async function handler(req, res) {
  const symbol = String(req.query?.symbol || "").trim().toUpperCase();
  if (!/^[A-Z0-9&-]{1,20}$/.test(symbol)) {
    return res.status(400).json({ error: "Enter a valid NSE ticker symbol." });
  }

  try {
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS`);
    url.searchParams.set("range", "1y");
    url.searchParams.set("interval", "1d");
    const upstream = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SmartAveragerMonitor/1.0)",
        "Accept": "application/json"
      }
    });
    const body = await upstream.text();
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Yahoo Finance returned HTTP ${upstream.status}. Try again later.` });
    }
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.setHeader("Content-Type", "application/json");
    return res.status(200).send(body);
  } catch (error) {
    return res.status(502).json({ error: "Market data provider could not be reached. Please try again later." });
  }
}