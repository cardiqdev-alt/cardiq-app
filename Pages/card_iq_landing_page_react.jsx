import React, { useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, BarChart2, Bell, ScanLine, Sparkles, ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import { supabase } from 'C:\Users\Wyatt\cardflip-webtest';

// Tailwind palette — tuned to match the app's noir neon look
const palette = {
  bg: "#0B0F1A",
  panel: "#11162A",
  border: "#1A2140",
  text: "#E6E8EF",
  subtext: "#9AA4BF",
  accent: "#7AF8A0",
  accent2: "#6C8CFF",
};

export default function CardIQLandingPage() {
  const [email, setEmail] = useState("");
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoining(true);
    // Stub: wire up to your backend/form service later
    await new Promise((r) => setTimeout(r, 650));
    setJoined(true);
    setJoining(false);
  };

  return (
    <div className="min-h-screen w-full" style={{ background: `radial-gradient(90% 60% at 50% -10%, rgba(108,140,255,0.14), transparent 60%), radial-gradient(70% 40% at 110% 10%, rgba(122,248,160,0.08), transparent 60%), ${palette.bg}` }}>
      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-black/30 border-b" style={{ borderColor: palette.border }}>
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl" style={{ background: `linear-gradient(135deg, ${palette.accent} 0%, ${palette.accent2} 100%)` }} />
            <span className="font-semibold text-lg" style={{ color: palette.text }}>CardIQ</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm" style={{ color: palette.subtext }}>
            <a className="hover:text-white transition" href="#features">Features</a>
            <a className="hover:text-white transition" href="#how">How it works</a>
            <a className="hover:text-white transition" href="#pricing">Pricing</a>
            <a className="hover:text-white transition" href="#faq">FAQ</a>
          </nav>
          <a href="#join" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold" style={{ backgroundColor: "#0F1528", color: palette.text, border: `1px solid ${palette.border}` }}>
            Join waitlist <ArrowRight size={16} />
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10">
          <div className="flex flex-col justify-center">
            <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-4xl md:text-5xl font-extrabold leading-tight" style={{ color: palette.text }}>
              Know your collection’s <span style={{ color: palette.accent }}>true value</span>.
            </motion.h1>
            <p className="mt-4 text-base md:text-lg" style={{ color: palette.subtext }}>
              CardIQ tracks prices, surfaces movers, and shows real P&L across your Magic: The Gathering collection—without the spreadsheet pains.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href="#join" className="rounded-2xl px-5 py-3 font-semibold shadow-md" style={{ background: palette.accent, color: "#0B121F" }}>Join the waitlist</a>
              <a href="#features" className="rounded-2xl px-5 py-3 font-semibold border" style={{ borderColor: palette.border, color: palette.text }}>See features</a>
            </div>
            <div className="mt-6 flex items-center gap-4 text-xs" style={{ color: palette.subtext }}>
              <div className="flex items-center gap-2"><ShieldCheck size={16} /> Local-first snapshots</div>
              <div className="flex items-center gap-2"><Sparkles size={16} /> Noir neon UI</div>
            </div>
          </div>

          {/* Mock device / screenshot frame */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className="relative">
            <div className="aspect-[9/19.5] w-full max-w-sm mx-auto rounded-[2rem] border shadow-2xl" style={{ borderColor: palette.border, background: `linear-gradient(180deg, #0F1528 0%, #0B0F1A 100%)` }}>
              <div className="h-6" />
              <div className="px-4 pb-4">
                <div className="rounded-xl p-4" style={{ background: "#0F1528", border: `1px solid ${palette.border}` }}>
                  <div className="text-sm" style={{ color: palette.subtext }}>Total Collection</div>
                  <div className="text-2xl font-extrabold mt-1" style={{ color: palette.text }}>$12,845.22</div>
                  <div className="mt-2 text-xs font-semibold" style={{ color: palette.accent }}>▲ 8.4% (30d)</div>
                  <div className="mt-3 h-16 rounded" style={{ background: `linear-gradient(90deg, ${palette.accent}22, ${palette.accent2}22)` }} />
                </div>
                <div className="grid grid-cols-3 gap-3 mt-3">
                  {[
                    { label: "Owned Cards", value: "426", icon: <BarChart2 size={16} /> },
                    { label: "Avg Value", value: "$30.12" },
                    { label: "Alerts", value: "6", icon: <Bell size={16} /> },
                  ].map((k, i) => (
                    <div key={i} className="rounded-xl p-3" style={{ background: "#0F1528", border: `1px solid ${palette.border}` }}>
                      <div className="text-[11px] flex items-center gap-1" style={{ color: palette.subtext }}>{k.icon}{k.label}</div>
                      <div className="text-base font-bold" style={{ color: palette.text }}>{k.value}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl p-3" style={{ background: "#0F1528", border: `1px solid ${palette.border}` }}>
                  <div className="text-xs font-semibold mb-2" style={{ color: palette.text }}>Top Movers</div>
                  {["Ragavan, Nimble Pilferer", "Solitude", "Sheoldred, the Apocalypse"].map((n, i) => (
                    <div key={i} className="flex items-center justify-between py-1 text-xs">
                      <span className="truncate" style={{ color: palette.subtext }}>{n}</span>
                      <span className="font-bold" style={{ color: i === 2 ? "#FF9AA2" : palette.accent }}>{i === 2 ? "▼ 4.2%" : "▲ 6.8%"}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Social proof / mini highlights */}
      <section className="mx-auto max-w-7xl px-4 pb-6">
        <div className="grid md:grid-cols-3 gap-3">
          {[
            { icon: <TrendingUp className="text-emerald-300" />, title: "Top Movers", text: "See what’s surging or sliding across your collection." },
            { icon: <ScanLine className="text-indigo-300" />, title: "Fast Scanner", text: "Add cards in seconds with a post-scan confirm step." },
            { icon: <Bell className="text-rose-300" />, title: "Smart Alerts", text: "Set thresholds or % changes, get a daily digest." },
          ].map((f, i) => (
            <div key={i} className="rounded-2xl p-4" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
              <div className="flex items-center gap-2">
                {f.icon}
                <div className="font-semibold" style={{ color: palette.text }}>{f.title}</div>
              </div>
              <p className="mt-1 text-sm" style={{ color: palette.subtext }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Features that earn their keep</h2>
        <p className="mt-2 max-w-2xl text-sm" style={{ color: palette.subtext }}>CardIQ focuses on signal over noise: valuation clarity, trend detection, and quick capture—so you can spend more time playing and less time counting.</p>

        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {[
            {
              title: "Collection value & P\u0026L",
              text: "See total value and profit/loss vs. your entry price with daily deltas.",
            },
            {
              title: "Top movers (7/30d)",
              text: "Local price snapshots power fast rankings with no vendor lock-in.",
            },
            {
              title: "Most valuable & multiples",
              text: "Rank by single-copy price or total value and spot duplicates at a glance.",
            },
            {
              title: "Scanner with confirm",
              text: "Add cards quickly, then confirm set/finish to keep data clean.",
            },
          ].map((item, idx) => (
            <div key={idx} className="rounded-2xl p-5" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
              <div className="text-lg font-bold" style={{ color: palette.text }}>{item.title}</div>
              <p className="mt-1 text-sm" style={{ color: palette.subtext }}>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>How it works</h2>
        <div className="grid md:grid-cols-3 gap-6 mt-6">
          {[
            { step: 1, title: "Scan or add", desc: "Import with the camera or search by name." },
            { step: 2, title: "Track automatically", desc: "We snapshot prices locally and compute trends." },
            { step: 3, title: "Act smart", desc: "See movers, set alerts, and optimize your collection." },
          ].map((s) => (
            <div key={s.step} className="rounded-2xl p-5 h-full" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full grid place-items-center text-sm font-bold" style={{ background: "#0F1528", color: palette.accent, border: `1px solid ${palette.border}` }}>{s.step}</div>
                <div className="font-semibold" style={{ color: palette.text }}>{s.title}</div>
              </div>
              <p className="mt-2 text-sm" style={{ color: palette.subtext }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Simple pricing</h2>
        <p className="mt-2 text-sm" style={{ color: palette.subtext }}>Start free. Upgrade if you want deeper history and pro alerts.</p>
        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {[{
            name: "Free",
            price: "$0",
            cta: "Get started",
            features: [
              "Add collection & watchlist",
              "Local price snapshots",
              "Top movers (7/30d)",
              "Most valuable & multiples",
            ],
          },{
            name: "Pro",
            price: "Coming soon",
            cta: "Join waitlist",
            features: [
              "90d/All charts & exports",
              "Advanced alerts & daily digest",
              "Batch scanner + review",
              "Cloud backup (optional)",
            ],
          }].map((tier, i) => (
            <div key={i} className="rounded-2xl p-6 flex flex-col" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
              <div className="flex items-center justify-between">
                <div className="text-xl font-bold" style={{ color: palette.text }}>{tier.name}</div>
                {i === 1 && (
                  <span className="text-xs rounded-full px-2 py-1" style={{ background: "#0F1528", color: palette.accent, border: `1px solid ${palette.border}` }}>Most popular</span>
                )}
              </div>
              <div className="mt-2 text-2xl font-extrabold" style={{ color: i === 0 ? palette.text : palette.accent2 }}>{tier.price}</div>
              <ul className="mt-4 space-y-2 text-sm" style={{ color: palette.subtext }}>
                {tier.features.map((f, idx) => (
                  <li key={idx} className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16} /> {f}</li>
                ))}
              </ul>
              <a href="#join" className="mt-6 inline-flex items-center justify-center rounded-xl px-4 py-2 font-semibold" style={{ background: i===0 ? palette.accent : "#0F1528", color: i===0 ? "#0B121F" : palette.text, border: `1px solid ${palette.border}` }}>{tier.cta}</a>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>FAQ</h2>
        <div className="grid md:grid-cols-2 gap-6 mt-6">
          {[{
            q: "Do I need an account?",
            a: "No. CardIQ works locally by default. A Pro backup option will be offered later.",
          },{
            q: "Where do prices come from?",
            a: "We snapshot the price fields available on add and compute trends locally.",
          },{
            q: "Is there a scanner?",
            a: "Yes—there’s a fast camera flow with a post-scan confirm step to keep data clean.",
          },{
            q: "Will there be Android and iOS apps?",
            a: "Yes. Cross‑platform from day one via Expo.",
          }].map((f, i) => (
            <div key={i} className="rounded-2xl p-5" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
              <div className="font-semibold" style={{ color: palette.text }}>{f.q}</div>
              <p className="mt-1 text-sm" style={{ color: palette.subtext }}>{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Join Waitlist */}
      <section id="join" className="mx-auto max-w-7xl px-4 py-14">
        <div className="rounded-3xl p-8 md:p-10 grid md:grid-cols-2 gap-8 items-center" style={{ background: `linear-gradient(135deg, ${palette.accent}10, ${palette.accent2}10)`, border: `1px solid ${palette.border}` }}>
          <div>
            <h3 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Be first to try CardIQ</h3>
            <p className="mt-2 text-sm" style={{ color: palette.subtext }}>We’re inviting users in waves. Join the list and we’ll send you early access and updates.</p>
            <ul className="mt-4 text-sm space-y-1" style={{ color: palette.subtext }}>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16}/> No spam—ever</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16}/> Early feature flags</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16}/> Community voting</li>
            </ul>
          </div>
          <form onSubmit={handleJoin} className="flex flex-col gap-3">
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl px-4 py-3 bg-[#0F1528] border outline-none focus:ring"
              style={{ borderColor: palette.border, color: palette.text }}
            />
            <button disabled={joining || joined} className="rounded-xl px-5 py-3 font-semibold shadow-md disabled:opacity-70"
              style={{ background: palette.accent, color: "#0B121F" }}>
              {joined ? "You're on the list!" : (joining ? "Adding…" : "Join waitlist")}
            </button>
            <p className="text-xs" style={{ color: palette.subtext }}>By joining you agree to receive CardIQ updates. You can unsubscribe anytime.</p>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-10" style={{ borderColor: palette.border }}>
        <div className="mx-auto max-w-7xl px-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg" style={{ background: `linear-gradient(135deg, ${palette.accent} 0%, ${palette.accent2} 100%)` }} />
            <span className="font-semibold" style={{ color: palette.text }}>CardIQ</span>
            <span className="text-xs" style={{ color: palette.subtext }}>© {new Date().getFullYear()}</span>
          </div>
          <div className="text-xs" style={{ color: palette.subtext }}>
            Built with ❤️ for Magic: The Gathering players.
          </div>
        </div>
      </footer>
    </div>
  );
}
