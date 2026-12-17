import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, BarChart3,
  CheckCircle2, Clock3, Plus, RefreshCw, Search, ShieldAlert,
  Signal, Trash2, TrendingDown, TrendingUp, Wallet
} from "lucide-react";

const STORAGE_KEY = "smart-averager-watchlist-v1";
const DEFAULT_SYMBOLS = ["RELIANCE", "TATASTEEL", "INFY"];
const STORAGE_KEY = "smart-averager-watchlist-v1";
const DEFAULT_SYMBOLS = ["RELIANCE", "TATASTEEL", "INFY"];

// Common NSE listings for quick search. Users can still type any valid NSE ticker.
const NSE_COMPANIES = [
  ["RELIANCE", "Reliance Industries"], ["TCS", "Tata Consultancy Services"],
  ["HDFCBANK", "HDFC Bank"], ["ICICIBANK", "ICICI Bank"], ["INFY", "Infosys"],
  ["ITC", "ITC"], ["TATAMOTORS", "Tata Motors"], ["TATASTEEL", "Tata Steel"],
  ["SBIN", "State Bank of India"], ["BHARTIARTL", "Bharti Airtel"],
  ["LT", "Larsen & Toubro"], ["AXISBANK", "Axis Bank"], ["KOTAKBANK", "Kotak Mahindra Bank"],
  ["HINDUNILVR", "Hindustan Unilever"], ["BAJFINANCE", "Bajaj Finance"],
  ["MARUTI", "Maruti Suzuki"], ["SUNPHARMA", "Sun Pharma"], ["TITAN", "Titan Company"],
  ["WIPRO", "Wipro"], ["HCLTECH", "HCL Technologies"], ["NTPC", "NTPC"],
  ["POWERGRID", "Power Grid"], ["ONGC", "ONGC"], ["COALINDIA", "Coal India"],
  ["TATACONSUM", "Tata Consumer Products"], ["ASIANPAINT", "Asian Paints"],
  ["ULTRACEMCO", "UltraTech Cement"], ["JSWSTEEL", "JSW Steel"], ["ADANIENT", "Adani Enterprises"],
  ["ADANIPORTS", "Adani Ports"], ["BAJAJFINSV", "Bajaj Finserv"], ["HINDALCO", "Hindalco"],
  ["TECHM", "Tech Mahindra"], ["INDUSINDBK", "IndusInd Bank"], ["DRREDDY", "Dr Reddys Laboratories"],
  ["CIPLA", "Cipla"], ["DIVISLAB", "Divis Laboratories"], ["GRASIM", "Grasim Industries"],
  ["BPCL", "Bharat Petroleum"], ["IOC", "Indian Oil"], ["EICHERMOT", "Eicher Motors"],
  ["HEROMOTOCO", "Hero MotoCorp"], ["BAJAJ-AUTO", "Bajaj Auto"], ["M&M", "Mahindra & Mahindra"],
  ["NESTLEIND", "Nestle India"], ["BRITANNIA", "Britannia Industries"], ["APOLLOHOSP", "Apollo Hospitals"],
  ["BEL", "Bharat Electronics"], ["HAL", "Hindustan Aeronautics"], ["TRENT", "Trent"],
  ["ZOMATO", "Eternal (formerly Zomato)"], ["DMART", "Avenue Supermarts"], ["IRCTC", "IRCTC"],
  ["PNB", "Punjab National Bank"], ["BANKBARODA", "Bank of Baroda"], ["CANBK", "Canara Bank"],
  ["IDFCFIRSTB", "IDFC First Bank"], ["FEDERALBNK", "Federal Bank"], ["YESBANK", "Yes Bank"],
  ["PFC", "Power Finance Corporation"], ["RECLTD", "REC"], ["IRFC", "Indian Railway Finance Corporation"],
  ["VEDL", "Vedanta"], ["SAIL", "Steel Authority of India"], ["NMDC", "NMDC"],
  ["GAIL", "GAIL India"], ["DLF", "DLF"], ["GODREJCP", "Godrej Consumer Products"],
  ["PIDILITIND", "Pidilite Industries"], ["DABUR", "Dabur India"], ["INDIGO", "InterGlobe Aviation"],
  ["TVSMOTOR", "TVS Motor"], ["ASHOKLEY", "Ashok Leyland"], ["BHEL", "BHEL"],
  ["JINDALSTEL", "Jindal Steel"], ["SHRIRAMFIN", "Shriram Finance"], ["MOTHERSON", "Samvardhana Motherson"],
  ["POLICYBZR", "PB Fintech"], ["PAYTM", "One 97 Communications"], ["NYKAA", "FSN E-Commerce"],
  ["BIOCON", "Biocon"], ["LUPIN", "Lupin"], ["AUROPHARMA", "Aurobindo Pharma"],
  ["TORNTPHARM", "Torrent Pharmaceuticals"], ["MAXHEALTH", "Max Healthcare"]
];

function readSavedSymbols() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(value) && value.length ? value : DEFAULT_SYMBOLS;
  } catch {
    return DEFAULT_SYMBOLS;
  }
}

const money = (value) => value == null || !Number.isFinite(value)
  ? "—"
  : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

const dateLabel = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  : "—";

async function fetchStock(symbol) {
  // Same-origin Vercel function avoids browser CORS restrictions from Yahoo Finance.
  const response = await fetch(`/api/stock?symbol=${encodeURIComponent(symbol)}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Market data request failed (${response.status})`);
  const result = payload?.chart?.result?.[0];
  if (!result) throw new Error(payload?.chart?.error?.description || "No NSE data returned. Check the ticker and try again.");

  const timestamps = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const rows = timestamps.map((time, index) => ({
    date: new Date(time * 1000),
    high: quote.high?.[index],
    close: quote.close?.[index],
  })).filter((row) => Number.isFinite(row.high) && Number.isFinite(row.close));

  if (rows.length < 10) throw new Error("Not enough daily price history was returned.");

  let highIndex = 0;
  rows.forEach((row, index) => {
    if (row.high > rows[highIndex].high) highIndex = index;
  });

  const fromHigh = rows.slice(highIndex);
  let runningTotal = 0;
  const averages = fromHigh.map((row, index) => {
    runningTotal += row.close;
    return { ...row, average: runningTotal / (index + 1) };
  });

  let consecutiveRises = 0;
  for (let i = averages.length - 1; i > 0; i -= 1) {
    if (averages[i].average > averages[i - 1].average) consecutiveRises += 1;
    else break;
  }

  const latest = rows[rows.length - 1];
  const highRow = rows[highIndex];
  const recovery = latest.close > 0 ? Math.max(0, ((highRow.high - latest.close) / latest.close) * 100) : 0;
  const sessionsSinceHigh = fromHigh.length;

  let signalText = "HOLD / AVOID";
  let signalTone = "red";
  if (sessionsSinceHigh < 10) {
    signalText = "WAIT";
    signalTone = "slate";
  } else if (consecutiveRises >= 9) {
    signalText = "BUY / AVERAGE OUT";
    signalTone = "green";
  } else if (consecutiveRises >= 5) {
    signalText = "WATCHING";
    signalTone = "orange";
  }

  return {
    symbol, price: latest.close, high: highRow.high, highDate: highRow.date,
    average: averages[averages.length - 1].average, consecutiveRises,
    recovery, sessionsSinceHigh, signalText, signalTone,
    updatedAt: new Date(), error: null,
  };
}

function SignalPill({ tone, children }) {
  const styles = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    orange: "bg-amber-50 text-amber-700 ring-amber-200",
    red: "bg-rose-50 text-rose-700 ring-rose-200",
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
  };
  return <span className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold tracking-wide ring-1 ring-inset ${styles[tone] || styles.slate}`}>{children}</span>;
}

function Metric({ label, value, helper, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}<Icon size={16} className="text-slate-400" />
      </div>
      <div className="text-xl font-bold tracking-tight text-slate-900">{value}</div>
      {helper && <div className="mt-1 text-xs text-slate-500">{helper}</div>}
    </div>
  );
}

function StockCard({ stock, onRemove, onRefresh, refreshing }) {
  const progress = Math.min(100, (stock.consecutiveRises / 9) * 100);
  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0f7] text-[#2c3e50]"><BarChart3 size={20} /></div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{stock.symbol}</h2>
              <p className="text-xs text-slate-500">NSE · Daily data</p>
            </div>
          </div>
          <p className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">{money(stock.price)}</p>
          <p className="mt-0.5 text-xs text-slate-500">Latest available closing price</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {stock.error ? <SignalPill tone="red">DATA ERROR</SignalPill> : <SignalPill tone={stock.signalTone}>{stock.signalText}</SignalPill>}
          <div className="flex gap-1">
            <button onClick={() => onRefresh(stock.symbol)} disabled={refreshing} aria-label={`Refresh ${stock.symbol}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /></button>
            <button onClick={() => onRemove(stock.symbol)} aria-label={`Remove ${stock.symbol}`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>
          </div>
        </div>
      </div>

      {stock.error ? (
        <div className="flex gap-3 p-5 text-sm text-rose-700"><AlertCircle size={18} className="mt-0.5 shrink-0" /><div><p className="font-semibold">Could not load this stock</p><p className="mt-1 text-rose-600">{stock.error}</p></div></div>
      ) : (
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="52-week high" value={money(stock.high)} helper={dateLabel(stock.highDate)} icon={TrendingUp} />
            <Metric label="Cumulative average" value={money(stock.average)} helper={`${stock.sessionsSinceHigh} trading sessions from high date`} icon={Activity} />
            <Metric label="Consecutive rises" value={`${stock.consecutiveRises} / 9`} helper="Cumulative average trend" icon={ArrowUpRight} />
            <Metric label="Recovery needed" value={`${stock.recovery.toFixed(2)}%`} helper="Rise from latest close to 52W high" icon={ArrowDownRight} />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">Progress towards 9 rising sessions</span>
              <span className="font-bold tabular-nums text-slate-700">{Math.min(stock.consecutiveRises, 9)} / 9</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[#27ae60] transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <p className="text-[11px] text-slate-400">Updated {stock.updatedAt ? stock.updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}</p>
        </div>
      )}
    </article>
  );
}

export default function App() {
  const [symbols, setSymbols] = useState(readSavedSymbols);
  const [stocks, setStocks] = useState({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshingSymbol, setRefreshingSymbol] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
  }, [symbols]);

  const refreshOne = useCallback(async (symbol) => {
    setRefreshingSymbol(symbol);
    try {
      const stock = await fetchStock(symbol);
      setStocks((current) => ({ ...current, [symbol]: stock }));
    } catch (error) {
      setStocks((current) => ({ ...current, [symbol]: { symbol, error: error.message } }));
    } finally {
      setRefreshingSymbol("");
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (!symbols.length) return;
    setLoading(true);
    setNotice("");
    await Promise.all(symbols.map(async (symbol) => {
      try {
        const stock = await fetchStock(symbol);
        setStocks((current) => ({ ...current, [symbol]: stock }));
      } catch (error) {
        setStocks((current) => ({ ...current, [symbol]: { symbol, error: error.message } }));
      }
    }));
    setLoading(false);
  }, [symbols]);

  useEffect(() => { refreshAll(); }, []); // Initial watchlist load only.

  const addSymbol = (event) => {
    event.preventDefault();
    const symbol = input.trim().toUpperCase().replace(/\.NS$/, "");
    if (!/^[A-Z0-9&-]{1,20}$/.test(symbol)) {
      setNotice("Enter a valid NSE ticker, for example RELIANCE or TATASTEEL.");
      return;
    }
    if (symbols.includes(symbol)) {
      setNotice(`${symbol} is already in your watchlist.`);
      return;
    }
    setSymbols((current) => [...current, symbol]);
    setInput("");
    setNotice(`${symbol} added. Loading market data…`);
    refreshOne(symbol);
  };

  const removeSymbol = (symbol) => {
    setSymbols((current) => current.filter((item) => item !== symbol));
    setStocks((current) => {
      const next = { ...current };
      delete next[symbol];
      return next;
    });
  };

  const loadedCount = useMemo(() => symbols.filter((symbol) => stocks[symbol] && !stocks[symbol].error).length, [symbols, stocks]);

  return (
    <div className="min-h-screen bg-[#f3f6fa]">
      <header className="bg-[#182b45] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-7 pt-6 sm:px-6 sm:pt-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/10 p-3"><Activity size={25} /></div>
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-200">Personal market dashboard</p><h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Smart Averager Monitor</h1></div>
            </div>
            <button onClick={refreshAll} disabled={loading || !symbols.length} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#182b45] shadow-sm hover:bg-blue-50 disabled:opacity-60">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />{loading ? "Refreshing…" : "Refresh All"}
            </button>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-blue-100">
            <span className="flex items-center gap-2"><Wallet size={15} />{symbols.length} watchlist stocks</span>
            <span className="flex items-center gap-2"><CheckCircle2 size={15} />{loadedCount} loaded</span>
            <span className="flex items-center gap-2"><Clock3 size={15} />Last 1 year · Daily candles</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4"><h2 className="text-base font-extrabold text-slate-900">Your watchlist</h2><p className="mt-1 text-sm text-slate-500">Add an NSE ticker to monitor its cumulative average from the 52-week high date.</p></div>
          <form onSubmit={addSymbol} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input list="nse-company-options" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Search company or enter NSE symbol" autoComplete="off" className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" /><datalist id="nse-company-options">{NSE_COMPANIES.map(([symbol, company]) => <option key={symbol} value={symbol}>{company}</option>)}</datalist>
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2c3e50] px-5 py-3 text-sm font-bold text-white hover:bg-[#1d2c3a]"><Plus size={17} />Add stock</button>
          </form>
          {notice && <p className="mt-3 text-sm text-slate-600">{notice}</p>}
        </section>

        {symbols.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <BarChart3 size={32} className="mx-auto text-slate-400" /><h3 className="mt-3 font-bold text-slate-800">Your watchlist is empty</h3><p className="mt-1 text-sm text-slate-500">Add an NSE ticker above to get started.</p>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {symbols.map((symbol) => stocks[symbol]
              ? <StockCard key={symbol} stock={stocks[symbol]} onRemove={removeSymbol} onRefresh={refreshOne} refreshing={refreshingSymbol === symbol} />
              : <div key={symbol} className="flex min-h-48 items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500"><RefreshCw size={17} className="mr-2 animate-spin" />Loading {symbol}…</div>
            )}
          </section>
        )}

        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3"><ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-700" /><div><h3 className="font-bold text-amber-900">How to read the monitor</h3><p className="mt-1 text-sm leading-6 text-amber-900/80">WAIT: fewer than 10 trading sessions since the 52-week high. WATCHING: 5–8 consecutive rises in the cumulative average. BUY / AVERAGE OUT: 9 or more consecutive rises. HOLD / AVOID: fewer than 5 rises. These are user-defined tracking labels, not recommendations.</p></div></div>
        </section>

        <footer className="space-y-2 pb-4 text-center text-xs leading-5 text-slate-500">
          <p className="font-semibold text-slate-600">By Mahesh Chander Kaushik | NISM Certified SEBI Registered Research Analyst</p>
          <p>Educational and informational use only. Not investment advice. Verify all prices and corporate actions with official exchange or broker data before making decisions.</p>
          <p>Data is requested from Yahoo Finance through a public CORS proxy. Availability, accuracy, delays and symbol coverage are not guaranteed.</p>
        </footer>
      </main>
    </div>
  );
}
