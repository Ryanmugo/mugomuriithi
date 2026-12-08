import { BookOpen, BarChart3, Database, Lightbulb, ShieldCheck, TrendingUp } from "lucide-react";
import Sidebar from "../components/Sidebar";

const lessons = [
  {
    icon: Database,
    title: "Start with data quality",
    level: "Foundation",
    body: "Before trusting a chart or forecast, understand where the information came from and whether it is complete.",
    points: [
      "Missing values can hide important activity.",
      "Duplicate transactions can inflate totals.",
      "Inconsistent dates or product names can split one business measure into several categories.",
    ],
    takeaway: "Clean, consistent data makes business analysis more dependable.",
  },
  {
    icon: TrendingUp,
    title: "Understand trends",
    level: "Performance",
    body: "A trend describes how a business measure changes over time. One unusually strong or weak day does not always indicate a lasting change.",
    points: [
      "Compare equivalent periods, such as this month with the previous month.",
      "Look for repeated patterns rather than reacting to one observation.",
      "Check whether seasonality, promotions or stock availability could explain a movement.",
    ],
    takeaway: "A trend is a signal to investigate, not proof of the cause.",
  },
  {
    icon: BarChart3,
    title: "Read a forecast",
    level: "Planning",
    body: "A forecast estimates future values from historical patterns. It is a planning aid, not a guarantee of what will happen.",
    points: [
      "Check the target being forecast, such as revenue or units sold.",
      "Understand the forecast frequency and horizon.",
      "Review forecast quality and uncertainty before using the estimate in a purchase or staffing decision.",
    ],
    takeaway: "Use forecasts to prepare options and monitor risk, not to remove human judgement.",
  },
  {
    icon: Lightbulb,
    title: "Turn insights into decisions",
    level: "Action",
    body: "An insight describes what the data suggests. A recommendation proposes an action that management can evaluate.",
    points: [
      "Ask what evidence supports the recommendation.",
      "Consider cost, cash flow, supplier lead times and customer demand.",
      "Track what happened after the action so the business can learn.",
    ],
    takeaway: "The best decision connects data evidence with real operating conditions.",
  },
  {
    icon: ShieldCheck,
    title: "Use AI responsibly",
    level: "Good practice",
    body: "AI can explain patterns and help explore questions, but its answers depend on the evidence available to it.",
    points: [
      "Ask for the calculation or data behind an important claim.",
      "Treat unknown or missing information as unknown.",
      "Avoid uploading personal or confidential information unless you have permission and a legitimate business reason.",
    ],
    takeaway: "Use MUGONEXT as a decision-support partner, not an unquestioned authority.",
  },
];

export default function Learning() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <div className="hidden shrink-0 lg:block"><Sidebar /></div>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-5xl">
            <div className="mb-8">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"><BookOpen size={14} /> MUGONEXT Business Learning</div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Understand the numbers behind your decisions.</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">Practical explanations to help you interpret data quality, business trends, forecasts and recommendations — without needing a data science background.</p>
            </div>
            <div className="space-y-4">
              {lessons.map((lesson, index) => {
                const Icon = lesson.icon;
                return (
                  <article key={lesson.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex items-start gap-4">
                      <div className="rounded-xl bg-slate-100 p-3 text-slate-700"><Icon size={20} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-medium text-slate-400">LESSON {index + 1}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-500">{lesson.level}</span></div>
                        <h2 className="mt-1 text-lg font-semibold text-slate-900">{lesson.title}</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{lesson.body}</p>
                        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-500">
                          {lesson.points.map((point) => <li key={point}>{point}</li>)}
                        </ul>
                        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700"><strong>Key takeaway:</strong> {lesson.takeaway}</div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
