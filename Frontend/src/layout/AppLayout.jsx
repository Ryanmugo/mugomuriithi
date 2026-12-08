import { useEffect, useMemo, useState } from "react";
import { Bot, ChevronDown, Menu, X } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { AppShellContext } from "./ShellContext";
import AIAnalystPanel from "../components/ai/AIAnalystPanel";
import { getUploads } from "../services/api";
import { useAuth } from "../context/AuthContext";


const mobileLinks = [
  ["Dashboard", "/dashboard"],
  ["Datasets", "/datasets"],
  ["Forecasts", "/forecasts"],
  ["Recommendations", "/recommendations"],
  ["Learning", "/learning"],
];

function getLatestDataset(items) {
  return [...items]
    .filter((item) => !item?.deleted_at && !item?.is_archived)
    .sort((a, b) => {
      const idDiff = Number(b?.id || 0) - Number(a?.id || 0);
      return idDiff || new Date(b?.created_at || 0) - new Date(a?.created_at || 0);
    })[0] || null;
}

export default function AppLayout({ children }) {
  const { company } = useAuth();
  const location = useLocation();
  const [uploads, setUploads] = useState([]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [datasetId, setDatasetId] = useState("");

  useEffect(() => {
    let active = true;
    getUploads()
      .then((response) => {
        const items = Array.isArray(response)
          ? response
          : response?.items || response?.uploads || response?.data || [];
        if (active) {
          setUploads(items);
          const latest = getLatestDataset(items);
          setDatasetId((current) => current || String(latest?.id || latest?.upload_id || ""));
        }
      })
      .catch(() => {
        if (active) setUploads([]);
      });
    return () => { active = false; };
  }, [location.pathname]);

  const datasets = useMemo(
    () => uploads.filter((item) => !item?.deleted_at && !item?.is_archived),
    [uploads],
  );
  const selectedDataset = datasets.find(
    (item) => String(item?.id ?? item?.upload_id) === String(datasetId),
  ) || getLatestDataset(datasets);
  const companyName = company?.name || company?.company_name || "Your workspace";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <div className="hidden shrink-0 lg:block"><Sidebar /></div>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((open) => !open)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
                  aria-label="Toggle navigation"
                >
                  <Menu size={18} />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{companyName}</p>
                  <p className="text-[11px] text-slate-500">MUGONEXT business workspace</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-700"
              >
                <Bot size={15} /> <span className="hidden sm:inline">Ask AI Analyst</span><span className="sm:hidden">AI Analyst</span>
              </button>
            </div>
            {mobileMenuOpen && (
              <nav className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3 lg:hidden">
                {mobileLinks.map(([label, to]) => (
                  <NavLink key={to} to={to} onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => `rounded-lg px-3 py-2 text-xs font-medium ${isActive ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}`}>
                    {label}
                  </NavLink>
                ))}
              </nav>
            )}
          </header>
          <AppShellContext.Provider value={true}>
            {children}
          </AppShellContext.Provider>
        </div>
      </div>

      {assistantOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAssistantOpen(false);
        }}>
          <section className="flex h-full w-full max-w-[440px] flex-col bg-slate-50 p-3 shadow-2xl sm:p-4">
            <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Your AI Analyst</p>
                <p className="text-xs text-slate-500">Ask questions about your business data</p>
              </div>
              <button type="button" onClick={() => setAssistantOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close AI Analyst"><X size={18} /></button>
            </div>
            <label className="mb-3 block rounded-xl border border-slate-200 bg-white px-3 py-2">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dataset</span>
              <div className="flex items-center gap-2">
                <select value={String(selectedDataset?.id ?? selectedDataset?.upload_id ?? "")} onChange={(event) => setDatasetId(event.target.value)} className="w-full bg-transparent text-sm text-slate-700 outline-none" disabled={!datasets.length}>
                  {!datasets.length && <option value="">No datasets available</option>}
                  {datasets.map((item) => <option key={item.id ?? item.upload_id} value={String(item.id ?? item.upload_id)}>{item.dataset_name || item.filename || `Dataset ${item.id}`}</option>)}
                </select>
                <ChevronDown size={14} className="shrink-0 text-slate-400" />
              </div>
            </label>
            <div className="min-h-0 flex-1">
              <AIAnalystPanel dataset={selectedDataset} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
