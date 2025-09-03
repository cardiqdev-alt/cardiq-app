"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  BarChart2,
  Bell,
  ScanLine,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  UserPlus,
  Trophy,
  Sparkles,
  Wand2,
  Shield,
  Stars,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";

// Noir-neon palette
const palette = {
  bg: "#0B0F1A",
  panel: "#11162A",
  border: "#1A2140",
  text: "#E6E8EF",
  subtext: "#9AA4BF",
  accent: "#7AF8A0",
  accent2: "#6C8CFF",
  danger: "#FF9AA2",
};

/* -------------------- Recent Signups Ticker -------------------- */
function timeAgo(ts) {
  const t = typeof ts === "string" ? Date.parse(ts) : ts;
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 30) return "just now";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h`;
}

function RecentSignupsTicker() {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    let channel;

    const loadInitial = async () => {
      const { data, error } = await supabase.from("waitlist_ticker").select();
      if (!error && Array.isArray(data)) {
        setEvents(
          data
            .map((d) => ({ ...d, ts: typeof d.ts === "string" ? Date.parse(d.ts) : d.ts }))
            .slice(0, 40)
        );
      }
    };

    const subscribe = () => {
      channel = supabase
        .channel("waitlist-ins")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "waitlist" },
          (payload) => {
            const e = payload.new;
            const base = (e.display_name || (e.email || "").split("@")[0] || "U")[0] || "U";
            const name = `${base}.`;
            const evt = { id: e.id, name, city: e.city || "", ts: Date.parse(e.created_at) };
            setEvents((prev) => [...prev, evt].slice(-40));
          }
        )
        .subscribe();
    };

    loadInitial();
    subscribe();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const items = [...events, ...events]; // seamless loop

  return (
    <div
      className="relative overflow-hidden border-y"
      style={{ borderColor: palette.border, background: "#0F1528" }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-16"
        style={{ background: `linear-gradient(90deg, ${palette.bg} 0%, transparent 100%)` }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-16"
        style={{ background: `linear-gradient(270deg, ${palette.bg} 0%, transparent 100%)` }}
      />
      <motion.div
        className="flex gap-3 py-2"
        style={{ width: "200%" }}
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 24, ease: "linear", repeat: Infinity }}
      >
        {items.map((e, i) => (
          <div
            key={`${e.id}:${i}`}
            className="shrink-0 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs"
            style={{
              background: "#0F1528",
              border: `1px solid ${palette.border}`,
              color: palette.text,
            }}
          >
            <UserPlus size={14} className="text-emerald-300" />
            <span style={{ color: palette.text }}>
              {e.name} {e.city ? `from ${e.city} ` : ""}joined
            </span>
            <span className="opacity-80" style={{ color: palette.subtext }}>
              {timeAgo(e.ts)}
            </span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

/* -------------------- Page -------------------- */
export default function Page() {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  // UTM capture + honeypot (spam guard)
  const [utm, setUtm] = useState({ source: "", medium: "", campaign: "" });
  const [hp, setHp] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setUtm({
      source: p.get("utm_source") || "",
      medium: p.get("utm_medium") || "",
      campaign: p.get("utm_campaign") || "",
    });
  }, []);

  // Hype stats in hero (lightweight, just for flavor)
  const [stats, setStats] = useState({ movers: 18, alerts: 6, gainers: 12 });
  useEffect(() => {
    const id = setInterval(() => {
      setStats((s) => ({
        movers: Math.min(99, s.movers + (Math.random() > 0.65 ? 1 : 0)),
        alerts: Math.min(99, s.alerts + (Math.random() > 0.8 ? 1 : 0)),
        gainers: Math.min(99, s.gainers + (Math.random() > 0.55 ? 1 : 0)),
      }));
    }, 1800);
    return () => clearInterval(id);
  }, []);

  // Duplicate-safe join (no UPDATE required by RLS)
  async function handleJoin(e) {
    e.preventDefault();
    if (joining || joined) return;
    if (hp) return; // honeypot: bot bail

    setJoining(true);

    const emailNorm = (email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) {
      alert("Please enter a valid email.");
      setJoining(false);
      return;
    }

    const base = emailNorm.split("@")[0] || "Adventurer";
    const display_name = base.charAt(0).toUpperCase() + base.slice(1);

    try {
      const { error } = await supabase
        .from("waitlist")
        .upsert(
          {
            email: emailNorm,
            display_name,
            city: city || null,
            utm_source: utm.source,
            utm_medium: utm.medium,
            utm_campaign: utm.campaign,
          },
          { onConflict: "email", ignoreDuplicates: true, returning: "minimal" }
        );

      if (error) {
        console.log("Supabase error:", JSON.parse(JSON.stringify(error)));
        alert("Something went wrong joining the waitlist. Please try again.");
        return;
      }

      setJoined(true);
      setEmail("");
      setCity("");
    } catch (err) {
      console.error("Join failed:", err);
      alert("Something went wrong joining the waitlist. Please try again.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div
      className="min-h-screen w-full"
      style={{
        background: `radial-gradient(90% 60% at 50% -10%, rgba(108,140,255,0.14), transparent 60%), radial-gradient(70% 40% at 110% 10%, rgba(122,248,160,0.08), transparent 60%), ${palette.bg}`,
      }}
    >
      {/* FOMO bar */}
      <div
        className="w-full text-center text-xs py-2"
        style={{
          color: palette.text,
          background: `linear-gradient(90deg, ${palette.accent}20, ${palette.accent2}20)`,
        }}
      >
        ✨ Early access wave opens soon —{" "}
        <span className="font-semibold" style={{ color: palette.accent }}>
          claim your spot
        </span>{" "}
        and track your first wins.
      </div>

      {/* Header */}
      <header
        className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-black/30 border-b"
        style={{ borderColor: palette.border }}
      >
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="h-8 w-8 rounded-xl"
              style={{
                background: `linear-gradient(135deg, ${palette.accent} 0%, ${palette.accent2} 100%)`,
              }}
            />
            <span className="font-semibold text-lg" style={{ color: palette.text }}>
              CardIQ
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm" style={{ color: palette.subtext }}>
            <a className="hover:text-white transition" href="#features">Signals</a>
            <a className="hover:text-white transition" href="#how">Spellbook</a>
            <a className="hover:text-white transition" href="#pricing">Tiers</a>
            <a className="hover:text-white transition" href="#faq">FAQ</a>
          </nav>
          <a
            href="#join"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold"
            style={{ backgroundColor: "#0F1528", color: palette.text, border: `1px solid ${palette.border}` }}
          >
            Claim your edge <ArrowRight size={16} />
          </a>
        </div>
      </header>

      {/* Live signups ticker */}
      <RecentSignupsTicker />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10">
          <div className="flex flex-col justify-center">
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-4xl md:text-5xl font-extrabold leading-tight"
              style={{ color: palette.text }}
            >
              Turn your collection into <span style={{ color: palette.accent }}>an edge</span>.
            </motion.h1>
            <p className="mt-4 text-base md:text-lg" style={{ color: palette.subtext }}>
              CardIQ helps you follow the magic in your cards—spot rising stars, time your moves, and
              celebrate the wins. Less spreadsheet, more spark.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#join"
                className="rounded-2xl px-5 py-3 font-semibold shadow-md"
                style={{ background: palette.accent, color: "#0B121F" }}
              >
                Start your quest
              </a>
              <a
                href="#features"
                className="rounded-2xl px-5 py-3 font-semibold border"
                style={{ borderColor: palette.border, color: palette.text }}
              >
                View signals
              </a>
            </div>
            <div className="mt-6 flex items-center gap-4 text-xs" style={{ color: palette.subtext }}>
              <div className="flex items-center gap-2"><ShieldCheck size={16} /> Local-first snapshots</div>
              <div className="flex items-center gap-2"><Sparkles size={16} /> Noir neon UI</div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl px-3 py-2 flex items-center justify-between" style={{ background: "#0F1528", border: `1px solid ${palette.border}`, color: palette.text }}>
                <span className="flex items-center gap-2"><TrendingUp size={16} /> Movers</span>
                <strong>{stats.movers}</strong>
              </div>
              <div className="rounded-xl px-3 py-2 flex items-center justify-between" style={{ background: "#0F1528", border: `1px solid ${palette.border}`, color: palette.text }}>
                <span className="flex items-center gap-2"><Bell size={16} /> Alerts</span>
                <strong>{stats.alerts}</strong>
              </div>
              <div className="rounded-xl px-3 py-2 flex items-center justify-between" style={{ background: "#0F1528", border: `1px solid ${palette.border}`, color: palette.text }}>
                <span className="flex items-center gap-2"><Trophy size={16} /> Gainers</span>
                <strong>{stats.gainers}</strong>
              </div>
            </div>
          </div>

          {/* Mock device */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className="relative">
            <div className="aspect-[9/19.5] w-full max-w-sm mx-auto rounded-[2rem] border shadow-2xl" style={{ borderColor: palette.border, background: `linear-gradient(180deg, #0F1528 0%, #0B0F1A 100%)` }}>
              <div className="h-6" />
              <div className="px-4 pb-4">
                <div className="rounded-xl p-4" style={{ background: "#0F1528", border: `1px solid ${palette.border}` }}>
                  <div className="text-sm" style={{ color: palette.subtext }}>Total Collection</div>
                  <div className="text-2xl font-extrabold mt-1" style={{ color: palette.text }}>$12,845.22</div>
                  <div className="mt-2 text-xs font-semibold" style={{ color: palette.accent }}>▲ enchanted (30d)</div>
                  <div className="mt-3 h-16 rounded" style={{ background: `linear-gradient(90deg, ${palette.accent}22, ${palette.accent2}22)` }} />
                </div>
                <div className="grid grid-cols-3 gap-3 mt-3">
                  {[
                    { label: "Owned", value: "426", icon: <BarChart2 size={16} /> },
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
                  <div className="text-xs font-semibold mb-2" style={{ color: palette.text }}>Hot Movers</div>
                  {["Ragavan, Nimble Pilferer", "Solitude", "Sheoldred, the Apocalypse"].map((n, i) => (
                    <div key={i} className="flex items-center justify-between py-1 text-xs">
                      <span className="truncate" style={{ color: palette.subtext }}>{n}</span>
                      <span className="font-bold" style={{ color: i === 2 ? palette.danger : palette.accent }}>{i === 2 ? "▼ 4.2%" : "▲ 6.8%"}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Highlights */}
      <section className="mx-auto max-w-7xl px-4 pb-6">
        <div className="grid md:grid-cols-3 gap-3">
          {/* 1: Edge signals */}
          <div className="rounded-2xl p-4" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center gap-2">
              <TrendingUp className="text-emerald-300" />
              <div className="font-semibold" style={{ color: palette.text }}>Edge signals</div>
            </div>
            <p className="mt-1 text-sm" style={{ color: palette.subtext }}>
              Daily snapshots turn into quick 7/30/90-day trend calls—catch rising cards before the crowd.
            </p>
          </div>

          {/* 2: Fast, friendly adding — UPDATED */}
          <div className="rounded-2xl p-4" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center gap-2">
              <ScanLine className="text-indigo-300" />
              <div className="font-semibold" style={{ color: palette.text }}>Add cards in a flash</div>
            </div>
            <p className="mt-1 text-sm" style={{ color: palette.subtext }}>
              Scan or search, tap to confirm, done. Save stacks in seconds so your collection grows as fast as your hype.
            </p>
          </div>

          {/* 3: Alerts */}
          <div className="rounded-2xl p-4" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center gap-2">
              <Bell className="text-rose-300" />
              <div className="font-semibold" style={{ color: palette.text }}>Alerts that matter</div>
            </div>
            <p className="mt-1 text-sm" style={{ color: palette.subtext }}>
              Gentle pings when prices move—no noise, just helpful nudges to act with confidence.
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Play the market, keep the magic</h2>
        <p className="mt-2 max-w-2xl text-sm" style={{ color: palette.subtext }}>
          Built for collectors who think like adventurers. Get the info that actually helps you decide—fast.
        </p>
        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {[
            { title: "Real value tracking", text: "See current vs entry value across your cards and the whole collection—know when to hold or let go." },
            { title: "Top movers heat", text: "Automatic rankings across your collection with tap-through detail." },
            { title: "Most valuable & multiples", text: "Spot your treasures and your stacks. Toggle single vs subtotal value with one tap." },
            { title: "Calm daily digest", text: "A friendly recap of the moves—no spam, just signal." },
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
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Your playbook</h2>
        <div className="grid md:grid-cols-3 gap-6 mt-6">
          {[
            { step: 1, title: "Scan & add", desc: "Capture cards in seconds with post-scan confirm." },
            { step: 2, title: "Track & discover", desc: "Local snapshots and trends reveal what’s stirring in your collection." },
            { step: 3, title: "Act & celebrate", desc: "Set alerts, make the move, and keep score as your story grows." },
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
        <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Simple plans. Real edge.</h2>
        <p className="mt-2 text-sm" style={{ color: palette.subtext }}>
          Start free. Upgrade for deeper history and extra powers.
        </p>

        <div className="grid lg:grid-cols-3 md:grid-cols-2 gap-6 mt-8">
          {/* Free / Scout */}
          <div className="rounded-2xl p-6 flex flex-col" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold" style={{ color: palette.text }}>Free</div>
              <span className="text-xs rounded-full px-2 py-1" style={{ background: "#0F1528", color: palette.accent, border: `1px solid ${palette.border}` }}>Great start</span>
            </div>
            <div className="mt-2 text-2xl font-extrabold" style={{ color: palette.text }}>$0</div>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: palette.subtext }}>
              {[
                "Collection & watchlist",
                "Local price snapshots",
                "Top movers (7/30d)",
                "Most valuable & multiples",
              ].map((f, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="text-emerald-300" size={16} /> {f}
                </li>
              ))}
            </ul>
            <a href="#join" className="mt-6 inline-flex items-center justify-center rounded-xl px-4 py-2 font-semibold" style={{ background: palette.accent, color: "#0B121F" }}>
              Begin free
            </a>
          </div>

          {/* Pro / Heroic */}
          <div className="rounded-2xl p-6 flex flex-col" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold" style={{ color: palette.text }}>Pro</div>
              <span className="text-xs rounded-full px-2 py-1" style={{ background: "#0F1528", color: palette.accent2, border: `1px solid ${palette.border}` }}>Coming soon</span>
            </div>
            <div className="mt-2 text-2xl font-extrabold" style={{ color: palette.accent2 }}>—</div>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: palette.subtext }}>
              {[
                "90d/All charts & exports",
                "Advanced alerts & daily digest",
                "Batch scanner + review",
                "Cloud backup (optional)",
              ].map((f, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="text-emerald-300" size={16} /> {f}
                </li>
              ))}
            </ul>
            <a href="#join" className="mt-6 inline-flex items-center justify-center rounded-xl px-4 py-2 font-semibold" style={{ background: "#0F1528", color: palette.text, border: `1px solid ${palette.border}` }}>
              Join the waitlist
            </a>
          </div>

          {/* Mythic / Future tier with requested features */}
          <div className="rounded-2xl p-6 flex flex-col" style={{ background: palette.panel, border: `1px solid ${palette.border}` }}>
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold" style={{ color: palette.text }}>Mythic</div>
              <span className="text-xs rounded-full px-2 py-1" style={{ background: "#0F1528", color: "#FFD166", border: `1px solid ${palette.border}` }}>Future</span>
            </div>
            <div className="mt-2 text-2xl font-extrabold" style={{ color: "#FFD166" }}>—</div>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: palette.subtext }}>
              {[
                "Counterfeit detection (camera check)",
                "Grade recommendations (PSA/BGS/CGC)",
                "AI chat bot for values, trades & lore",
              ].map((f, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <Stars className="text-yellow-300" size={16} /> {f}
                </li>
              ))}
            </ul>
            <a href="#join" className="mt-6 inline-flex items-center justify-center rounded-xl px-4 py-2 font-semibold" style={{ background: "#0F1528", color: palette.text, border: `1px solid ${palette.border}` }}>
              Reserve a spot
            </a>
          </div>
        </div>
      </section>

      {/* Join Waitlist */}
      <section id="join" className="mx-auto max-w-7xl px-4 py-14">
        <div className="rounded-3xl p-8 md:p-10 grid md:grid-cols-2 gap-8 items-center" style={{ background: `linear-gradient(135deg, ${palette.accent}10, ${palette.accent2}10)`, border: `1px solid ${palette.border}` }}>
          <div>
            <h3 className="text-2xl md:text-3xl font-extrabold" style={{ color: palette.text }}>Be early. Stay ahead.</h3>
            <p className="mt-2 text-sm" style={{ color: palette.subtext }}>
              We’re inviting users in waves. Join and we’ll send early access and updates.
            </p>
            <ul className="mt-4 text-sm space-y-1" style={{ color: palette.subtext }}>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16} /> No spam—ever</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16} /> Early feature flags</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="text-emerald-300" size={16} /> Community voting</li>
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
            <input
              type="text"
              placeholder="City (optional)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-xl px-4 py-3 bg-[#0F1528] border outline-none focus:ring"
              style={{ borderColor: palette.border, color: palette.text }}
            />

            {/* Honeypot: hidden from users, bots often fill it */}
            <input
              type="text"
              name="company"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <button
              disabled={joining || joined}
              className="rounded-xl px-5 py-3 font-semibold shadow-md disabled:opacity-70"
              style={{ background: palette.accent, color: "#0B121F" }}
            >
              {joined ? "You're on the list!" : joining ? "Adding…" : "Claim your edge"}
            </button>
            <p className="text-xs" style={{ color: palette.subtext }}>
              By joining you agree to receive CardIQ updates. You can unsubscribe anytime.
            </p>
          </form>
        </div>
      </section>

      {/* Footer with risk note */}
      <footer className="border-t py-10" style={{ borderColor: palette.border }}>
        <div className="mx-auto max-w-7xl px-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg" style={{ background: `linear-gradient(135deg, ${palette.accent} 0%, ${palette.accent2} 100%)` }} />
            <span className="font-semibold" style={{ color: palette.text }}>CardIQ</span>
            <span className="text-xs" style={{ color: palette.subtext }}>© {new Date().getFullYear()}</span>
          </div>
          <div className="text-[11px]" style={{ color: palette.subtext }}>
            CardIQ provides tools and data. It is not financial advice. Prices can go up or down; past performance is not indicative of future results.
          </div>
        </div>
      </footer>
    </div>
  );
}
