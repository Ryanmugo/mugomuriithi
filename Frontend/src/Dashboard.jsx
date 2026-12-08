import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, BookOpen, CheckCircle2, Database,
  FileSpreadsheet, Gauge, Lightbulb, RefreshCw, TrendingUp,
} from "lucide-react";

import Sidebar from "./components/Sidebar";
import { useAuth } from "./context/AuthContext";
import {
  getCompany, getUploads, getForecasts, getRecommendations,
} from "./services/api";

function latest(items = []) {
  if (!Array.isArray(items) || !items.length) return null;
  return [...items].sort((a, b) => {
    const idDiff = Number(b?.id || 0) - Number(a?.id || 0);
    if (idDiff) return idDiff;
    return new Date(b?.created_at || 0) - new Date(a?.created_at || 0);
  })[0];
}

function number(value, digits = 0) {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
}

function predictionValues(forecast) {
  if (!Array.isArray(forecast?.predictions)) return [];
  return forecast.predictions.map((point, index) => ({
    label: point?.date || point?.timestamp || `Period ${index + 1}`,
    value: Number(point?.value ?? point?.prediction ?? point?.predicted_value ?? point?.yhat),
  })).filter((point) => Number.isFinite(point.value)).slice(0, 12);
}

function Metric({ label, value, explanation, icon: Icon, footnote }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
        </div>
        <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600"><Icon size={18} /></div>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">{explanation}</p>
      {footnote && <p className="mt-2 text-[11px] text-slate-400">{footnote}</p>}
    </article>
  );
}

export default function Dashboard() {
  const { company: authCompany } = useAuth();
  const [company, setCompany] = useState(authCompany);
  const [uploads, setUploads] = useState([]);
  const [forecasts, setForecasts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadDashboard(silent = false) {
    silent ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const [companyResult, uploadResult, forecastResult, recommendationResult] = await Promise.all([
        getCompany(), getUploads(), getForecasts(), getRecommendations(),
      ]);
      setCompany(Array.isArray(companyResult) ? companyResult[0] || authCompany : companyResult || authCompany);
      setUploads(Array.isArray(uploadResult) ? uploadResult : uploadResult?.items || []);
      setForecasts(Array.isArray(forecastResult) ? forecastResult : forecastResult?.items || []);
      setRecommendations(Array.isArray(recommendationResult) ? recommendationResult : recommendationResult?.items || recommendationResult?.recommendations || []);
    } catch (err) {
      setError(err?.message || "MUGONEXT could not load the latest business information.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    const timer = window.setInterval(() => loadDashboard(true), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const activeUploads = useMemo(
    () => uploads.filter((item) => !item.deleted_at && !item.is_archived),
    [uploads],
  );
  const selectedDataset = useMemo(() => latest(activeUploads), [activeUploads]);
  const selectedForecast = useMemo(
    () => latest(forecasts.filter((item) => !item.deleted_at && !item.is_archived && item.is_active !== false)),
    [forecasts],
  );
  const activeRecommendations = useMemo(
    () => recommendations.filter((item) => !["actioned", "archived", "completed", "dismissed"].includes(String(item.status || "active").toLowerCase())),
    [recommendations],
  );
  const points = useMemo(() => predictionValues(selectedForecast), [selectedForecast]);
  const quality = selectedDataset?.data_quality_score;
  const confidence = selectedForecast?.confidence_score;
  const companyName = company?.name || company?.company_name || "Your workspace";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <div className="hidden shrink-0 lg:block"><Sidebar /></div>

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1500px]">
            <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">Business workspace</p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Good to see you, {companyName}</h1>
                <p className="mt-1 text-sm text-slate-500">Understand your performance, explore your data and plan what comes next.</p>
              </div>
              <button onClick={() => loadDashboard(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50">
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Refresh
              </button>
            </header>

            {error && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

            <nav className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {[
                ["Dashboard", "/dashboard"],
                ["Datasets", "/datasets"],
                ["Forecasts", "/forecasts"],
                ["Recommendations", "/recommendations"],
                ["Learning", "/learning"],
              ].map(([label, to]) => (
                <Link key={to} to={to} className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600">
                  {label}
                </Link>
              ))}
            </nav>

            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              <Metric label="Datasets" value={loading ? "…" : number(activeUploads.length)} icon={Database} explanation="Datasets are the source material MUGONEXT uses to understand your business." footnote={selectedDataset?.dataset_name || "Upload a dataset to begin."} />
              <Metric label="Data quality" value={quality == null ? "—" : `${number(quality, 1)}%`} icon={Gauge} explanation="A quality score summarizes selected checks such as missing values and consistency. It is not a forecast accuracy score." footnote={selectedDataset ? `${number(selectedDataset.rows)} rows · ${number(selectedDataset.columns)} columns` : "No dataset selected"} />
              <Metric label="Forecast confidence" value={confidence == null ? "—" : `${number(confidence, 1)}%`} icon={TrendingUp} explanation="This is the confidence score returned by the forecasting engine. It should be interpreted alongside forecast quality and the historical data available." footnote={selectedForecast?.name || "Generate a forecast to see this measure."} />
              <Metric label="Open recommendations" value={loading ? "…" : number(activeRecommendations.length)} icon={Lightbulb} explanation="Recommendations translate detected patterns into actions for management to consider." footnote="Review the reasoning before acting." />
            </div>

            <div className="mt-6 grid gap-5">
              <div className="min-w-0 space-y-5">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">Your latest business outlook</h2>
                      <p className="mt-1 text-sm text-slate-500">A quick view of the most recent forecast generated from your data.</p>
                    </div>
                    {selectedForecast && <Link to="/forecasts" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950">View forecast <ArrowRight size={13} /></Link>}
                  </div>

                  {!selectedForecast ? (
                    <div className="mt-5 rounded-xl bg-slate-50 p-5">
                      <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-white p-2 text-slate-500"><Activity size={18} /></div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-800">Your forecast will appear here</h3>
                          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">Upload a dataset with a date field and a measurable business value, then generate a forecast. MUGONEXT will show the projected values here.</p>
                          <Link to="/datasets" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"><FileSpreadsheet size={14} /> Go to datasets</Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mt-5 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Forecast target</p><p className="mt-1 truncate text-sm font-semibold text-slate-900">{selectedForecast.target_column || "Business value"}</p></div>
                        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Forecast horizon</p><p className="mt-1 text-sm font-semibold text-slate-900">{number(selectedForecast.forecast_periods)} {selectedForecast.frequency || "periods"}</p></div>
                        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Forecast status</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900">{selectedForecast.status || "Available"}</p></div>
                      </div>
                      {points.length ? (
                        <div className="mt-5">
                          <p className="mb-3 text-xs font-medium text-slate-500">Predicted values · first {points.length} points</p>
                          <div className="flex h-36 items-end gap-2 rounded-xl bg-slate-50 px-3 pb-3 pt-5">
                            {points.map((point, index) => {
                              const max = Math.max(...points.map((item) => item.value), 1);
                              const height = Math.max(8, (Math.max(0, point.value) / max) * 100);
                              return <div key={`${point.label}-${index}`} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${point.label}: ${number(point.value, 2)}`}>
                                <div className="w-full max-w-10 rounded-t-md bg-slate-700 transition group-hover:bg-slate-500" style={{ height: `${height}%` }} />
                                <span className="max-w-full truncate text-[9px] text-slate-400">{String(point.label).slice(0, 7)}</span>
                              </div>;
                            })}
                          </div>
                          <p className="mt-2 text-[11px] leading-5 text-slate-400">Bars show forecast values only; they are not historical sales. Select the forecast page for full details and available uncertainty measures.</p>
                        </div>
                      ) : (
                        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">The latest forecast has no readable prediction points to chart. Open Forecasts to inspect its details.</p>
                      )}
                    </>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-2"><BookOpen size={17} className="text-slate-500" /><h2 className="text-base font-semibold text-slate-950">Learn to read your business</h2></div>
                  <p className="mt-1 text-sm text-slate-500">Short explanations help turn dashboard metrics into useful business knowledge.</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {[
                      ["Data quality", "Checks whether your uploaded information is complete and consistent enough to analyse.", "Why it matters: unreliable input can lead to misleading conclusions."],
                      ["Forecast confidence", "A score produced by the forecasting system to communicate confidence in its prediction.", "Why it matters: consider it together with forecast quality and historical coverage."],
                      ["Recommendations", "Suggested actions generated from patterns detected by MUGONEXT.", "Why it matters: a recommendation is a decision aid, not an instruction to follow blindly."],
                    ].map(([title, body, why]) => (
                      <article key={title} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
                        <p className="mt-2 text-xs leading-5 text-slate-600">{body}</p>
                        <p className="mt-2 text-xs leading-5 text-slate-500">{why}</p>
                      </article>
                    ))}
                  </div>
                  <Link to="/learning" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-black">Open Business Learning <ArrowRight size={13} /></Link>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h2 className="text-base font-semibold text-slate-950">Latest recommendations</h2><p className="mt-1 text-sm text-slate-500">Actions suggested from your forecast analysis.</p></div>
                    <Link to="/recommendations" className="text-xs font-semibold text-slate-600 hover:text-slate-950">View all</Link>
                  </div>
                  {activeRecommendations.length ? (
                    <div className="mt-4 divide-y divide-slate-100">
                      {activeRecommendations.slice(0, 3).map((item) => (
                        <div key={item.id} className="flex items-start gap-3 py-3">
                          <div className="mt-0.5 rounded-lg bg-amber-50 p-2 text-amber-700"><Lightbulb size={15} /></div>
                          <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-800">{item.title || item.recommendation || "Business recommendation"}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.reasoning || item.description || item.suggested_action || "Open the recommendation to review its supporting details."}</p></div>
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] capitalize text-slate-500">{item.priority || "review"}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No open recommendations yet. Generate a forecast and review its recommendations.</p>}
                </section>

                <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-500">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-slate-400" />
                  MUGONEXT separates calculated results from AI explanations. Always review the source data and business context before making operational decisions.
                </div>
              </div>

            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
