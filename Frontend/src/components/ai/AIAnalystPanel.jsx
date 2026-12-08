import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, LoaderCircle } from "lucide-react";
import { askDatasetQuestion } from "../../services/api";

const suggestions = [
  "What does this dataset tell me about my business?",
  "Which products or categories need attention?",
  "What should I watch over the next month?",
  "Explain the data quality of this dataset.",
];

export default function AIAnalystPanel({ dataset }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    setMessages([]);
    setSessionId(null);
    setError("");
  }, [dataset?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function submitQuestion(value = question) {
    const text = String(value || "").trim();
    if (!text || !dataset?.id || sending) return;

    setQuestion("");
    setError("");
    setMessages((current) => [...current, { role: "user", content: text }]);
    setSending(true);

    try {
      const result = await askDatasetQuestion(dataset.id, text, sessionId);
      setSessionId(result.session_id);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.answer,
          contextNote: result.context_note,
        },
      ]);
    } catch (err) {
      setError(err?.message || "The AI Analyst could not answer right now.");
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="flex min-h-[620px] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-6 xl:h-[calc(100vh-3rem)] xl:min-h-[620px] xl:w-[360px] xl:shrink-0">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
          <Bot size={19} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-900">MUGONEXT AI Analyst</h2>
          <p className="truncate text-xs text-slate-500">
            {dataset?.dataset_name || "Waiting for a dataset"}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700">
          {dataset ? "Dataset linked" : "Not connected"}
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-slate-900">
                <Sparkles size={16} />
                <span className="text-sm font-semibold">Explore your business data</span>
              </div>
              <p className="text-sm leading-6 text-slate-600">
                Ask questions about the selected dataset. I’ll explain the available
                evidence, highlight what needs attention, and tell you when the data
                cannot support a confident answer.
              </p>
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Try asking
              </p>
              <div className="space-y-2">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={!dataset || sending}
                    onClick={() => submitQuestion(item)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs leading-5 text-slate-600 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div className={message.role === "user"
                ? "max-w-[90%] rounded-2xl rounded-br-md bg-slate-900 px-3.5 py-3 text-sm leading-6 text-white"
                : "max-w-[96%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-700"}>
                <p className="whitespace-pre-wrap">{message.content}</p>
                {message.contextNote && (
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[10px] leading-4 text-slate-400">
                    {message.contextNote}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <LoaderCircle size={14} className="animate-spin" />
            Analysing your dataset…
          </div>
        )}
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <form
        className="border-t border-slate-100 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          submitQuestion();
        }}
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 focus-within:border-slate-400">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submitQuestion();
              }
            }}
            rows={2}
            maxLength={2000}
            disabled={!dataset || sending}
            placeholder={dataset ? "Ask about your dataset…" : "Upload a dataset to start"}
            className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-1 py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!dataset || !question.trim() || sending}
            aria-label="Send question"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Send size={15} />
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-4 text-slate-400">
          Answers are based on the selected dataset profile and available MUGONEXT forecasts.
        </p>
      </form>
    </aside>
  );
}
