import { useEffect, useMemo, useState } from "react";
import "./App.css";

// const API_URL = "http://localhost:8000/predict";
const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const API = import.meta.env.VITE_API_URL;
const SIGNIFICANT = 0.02;
fetch(`${API}/predict`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  },
  body: JSON.stringify({ text }),
})
const EXAMPLES = [
  { name: "English mix", text: "The delivery was late, but the support team fixed it quickly and were lovely about it." },
  { name: "اردو", text: "یہ پروڈکٹ بہت شاندار ہے، مجھے بہت پسند آئی۔" },
  { name: "Roman Urdu", text: "Service bohat kharab thi aur paise zaya ho gaye." },
  { name: "Plain statement", text: "The package arrived on Tuesday. It contains the items listed on the invoice." },
];

const MOOD = { positive: "😊", neutral: "😐", negative: "😞" };
const HEADLINE = "Know how your words land.".split(" ");

// Your model's labels are exactly: negative, neutral, positive
function toneOf(label) {
  const l = label.toLowerCase();
  if (l.includes("pos")) return "positive";
  if (l.includes("neg")) return "negative";
  return "neutral";
}

const clean = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function buildReason(result) {
  const label = result.label;
  const pct = (result.scores[0].score * 100).toFixed(0);
  const ranked = result.words.map((w) => ({ ...w, word: clean(w.word) })).filter((w) => w.word);
  const pick = (fn, sort, n) => ranked.filter(fn).sort(sort).slice(0, n).map((w) => `“${w.word}”`);
  const supports = pick((w) => w.impact > SIGNIFICANT, (a, b) => b.impact - a.impact, 4);
  const opposes = pick((w) => w.impact < -SIGNIFICANT, (a, b) => a.impact - b.impact, 2);
  if (!supports.length && !opposes.length)
    return `The model rated this ${label} (${pct}%), but no single word decided it. The overall phrasing carries the sentiment.`;
  let s = `The model rated this ${label} (${pct}%)`;
  if (supports.length) s += ` mainly because of ${supports.join(", ")}`;
  s += ".";
  if (opposes.length) s += ` ${opposes.join(", ")} pulled the other way, but not enough to change the result.`;
  return s;
}

function useCountUp(target, ms = 1000) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (target == null) return setV(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(target);
    let raf, start;
    const step = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / ms);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Dial({ angle, scanning }) {
  return (
    <svg viewBox="0 0 240 140" className="dial" role="img" aria-label="Sentiment dial">
      <defs>
        <linearGradient id="spectrum" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--negative)" />
          <stop offset="0.5" stopColor="var(--neutral)" />
          <stop offset="1" stopColor="var(--positive)" />
        </linearGradient>
      </defs>
      <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="var(--track)" strokeWidth="18" strokeLinecap="round" />
      <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="url(#spectrum)" strokeWidth="18" strokeLinecap="round" opacity="0.9" />
      <g className={`needle ${scanning ? "scan" : ""}`} style={scanning ? undefined : { transform: `rotate(${angle}deg)` }}>
        <line x1="120" y1="120" x2="120" y2="38" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <circle cx="120" cy="120" r="9" fill="var(--ink)" />
      <text x="20" y="138" className="dial-end" textAnchor="middle">Negative</text>
      <text x="220" y="138" className="dial-end" textAnchor="middle">Positive</text>
    </svg>
  );
}

export default function App() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [runId, setRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);

  async function analyze(input = text) {
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input }),
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = await res.json();
      setResult(data);
      setRunId((n) => n + 1);
      setHistory((h) =>
        [{ text: input, label: data.label, pct: data.scores[0].score * 100, tone: toneOf(data.label) },
          ...h.filter((x) => x.text !== input)].slice(0, 5)
      );
    } catch {
      setResult(null);
      setError("Could not reach the model server. Check that the backend is running on port 8000.");
    } finally {
      setLoading(false);
    }
  }

  const top = result?.scores?.[0];
  const tone = top ? toneOf(top.label) : "none";
  const probOf = (t) => result?.scores.filter((s) => toneOf(s.label) === t).reduce((a, s) => a + s.score, 0) ?? 0;
  const angle = result ? (probOf("positive") - probOf("negative")) * 78 : 0;
  const pct = useCountUp(top ? top.score * 100 : null);
  const confetti = useMemo(
    () => Array.from({ length: 24 }, (_, i) => ({
      x: (Math.random() - 0.5) * 380, y: -(90 + Math.random() * 200),
      r: Math.random() * 600, d: Math.random() * 180, c: i % 3,
    })),
    [runId]
  );
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="app" data-tone={tone}>
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />

      <header className="nav">
        <span className="brand"><span className="logo" />Tonewise</span>
        <nav><a href="#features">Features</a><a href="#how">How it works</a></nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="badge">Multilingual · English, اردو, Roman Urdu</span>
            <h1 aria-label="Know how your words land.">
              {HEADLINE.map((w, i) => (
                <span key={i} className="hw" style={{ "--i": i }} aria-hidden="true">{w}&nbsp;</span>
              ))}
            </h1>
            <p className="lede">
              Paste any review, message or comment. Tonewise reads it, scores the sentiment and shows the exact words that tipped the result.
            </p>

            <div className="editor">
              <textarea
                dir="auto"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && analyze()}
                placeholder="Type or paste your text here…"
                rows={5}
                aria-label="Text to analyze"
              />
              <div className="editor-foot">
                <span>{text.length} characters · {words} words</span>
                {text && <button className="link" onClick={() => { setText(""); setResult(null); }}>Clear</button>}
              </div>
            </div>

            <div className="actions">
              <button className="go" onClick={() => analyze()} disabled={loading || !text.trim()}>
                {loading ? <span className="dots"><i /><i /><i /></span> : "Analyze text"}
              </button>
              <span className="hint">or press Ctrl + Enter</span>
            </div>

            <div className="chips">
              <span className="chips-label">Try an example</span>
              {EXAMPLES.map((ex) => (
                <button key={ex.name} className="chip" onClick={() => { setText(ex.text); analyze(ex.text); }}>
                  {ex.name}
                </button>
              ))}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </div>

          <aside className="dial-card" aria-live="polite">
            {tone === "positive" && !loading && (
              <div className="confetti" key={runId} aria-hidden="true">
                {confetti.map((p, i) => (
                  <i key={i} className={`c${p.c}`} style={{ "--x": `${p.x}px`, "--y": `${p.y}px`, "--r": `${p.r}deg`, "--d": `${p.d}ms` }} />
                ))}
              </div>
            )}
            <Dial angle={angle} scanning={loading} />
            {top ? (
              <div className="dial-read" key={runId}>
                <div className="mood">{MOOD[tone]}</div>
                <div className="big-label">{top.label}</div>
                <div className="big-pct">{pct.toFixed(1)}<span>% confident</span></div>
              </div>
            ) : (
              <div className="dial-read idle">
                <div className="mood float">🙂</div>
                <div className="big-label muted">{loading ? "Reading…" : "Waiting for text"}</div>
                <div className="muted-sm">The needle moves once you analyze something.</div>
              </div>
            )}
          </aside>
        </section>

        {result && (
          <section className="details" key={runId}>
            <div className="card bars-card">
              <h2>Score by class</h2>
              <ul className="bars">
                {result.scores.map((s, i) => (
                  <li key={s.label} className={toneOf(s.label)}>
                    <span className="bar-name">{MOOD[toneOf(s.label)]} {s.label}</span>
                    <span className="track"><span className="fill" style={{ width: `${s.score * 100}%`, animationDelay: `${i * 120}ms` }} /></span>
                    <span className="bar-value">{(s.score * 100).toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card why-card">
              <h2>Why {top.label}?</h2>
              <p className="reason">{buildReason(result)}</p>
              <p className="marked" dir="auto" aria-label="Text with influential words highlighted">
                {result.words.map((w, i) => {
                  const strong = Math.abs(w.impact) > SIGNIFICANT;
                  const level = Math.round(20 + Math.min(1, Math.abs(w.impact) / 0.3) * 60);
                  const cls = !strong ? "w" : w.impact > 0 ? "w for" : "w against";
                  return (
                    <span key={i}>
                      <span className={cls} style={{ "--i": Math.min(i, 40), "--level": `${level}%` }}
                        title={strong ? `${w.impact > 0 ? "+" : ""}${(w.impact * 100).toFixed(1)} pts toward ${top.label}` : undefined}>
                        {w.word}
                      </span>{" "}
                    </span>
                  );
                })}
              </p>
              <p className="legend">
                <span className="w for sample">Highlighted</span> words support the result.{" "}
                <span className="w against sample">Dashed</span> words pull against it. Hover a word to see its effect.
              </p>
            </div>
          </section>
        )}

        {history.length > 0 && (
          <section className="history">
            <h2>Recent analyses</h2>
            <ul>
              {history.map((h) => (
                <li key={h.text}>
                  <button className={`hist ${h.tone}`} onClick={() => { setText(h.text); analyze(h.text); }}>
                    <span className="hist-badge">{MOOD[h.tone]} {h.label} · {h.pct.toFixed(0)}%</span>
                    <span className="hist-text" dir="auto">{h.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="features" className="features">
          <div className="feat f1"><h3>Speaks your language</h3><p>Built on a multilingual model, so English, Urdu and mixed text all work.</p></div>
          <div className="feat f2"><h3>Shows its reasoning</h3><p>See which words pushed the score up, and which pulled against it.</p></div>
          <div className="feat f3"><h3>Stays on your computer</h3><p>The model runs locally on your machine. Your text is never sent to a third party.</p></div>
        </section>

        <section id="how" className="how">
          <h2>How it works</h2>
          <ol>
            <li><strong>You write.</strong> Paste any text, up to a few paragraphs.</li>
            <li><strong>The model reads.</strong> It scores negative, neutral and positive, then picks the strongest.</li>
            <li><strong>Each word is tested.</strong> Tonewise removes one word at a time and watches how the score moves.</li>
          </ol>
        </section>
      </main>

      <footer>Word highlights show what the model reacted to. Sarcasm and negation can still fool it.</footer>
    </div>
  );
}
