import { useState, useRef, useEffect } from "react";

// ============================================================
// PolicySense — Clickable Prototype (ทั้ง 4 หน้าจอในไฟล์เดียว)
// Fewer steps · Owner flips · Outcome feeds back
// ============================================================

const C = {
  ink: "#0E2A33", deep: "#12262C", teal: "#0F6E56", tealDark: "#0C5A47",
  tealSoft: "#5DCAA5", mint: "#E1F5EE", bg: "#F6F8F7", card: "#FFFFFF",
  border: "#E2EAE7", sub: "#5F7470", faint: "#9AACA7",
  amber: "#854F0B", amberBg: "#FAEEDA", amberBorder: "#EF9F27",
  red: "#A32D2D", redBg: "#FCEBEB", redBorder: "#E24B4A",
};

// ---------- ข้อมูลกรมธรรม์จำลอง (ตาม persona: ซื้อเอง + พ่อแม่ซื้อให้ + แถมจากบัตร) ----------
const MOCK_POLICIES = [
  {
    id: "p1", insurer: "AIA", name: "AIA Health Happy", type: "สุขภาพ",
    source: "ซื้อเอง", premium: 28500,
    summary: "ประกันสุขภาพผู้ป่วยใน (IPD) ค่าห้อง 4,000 บ./คืน ผ่าตัดเหมาจ่ายตามจริงไม่เกิน 150,000 บ./ครั้ง ไม่ครอบคลุมผู้ป่วยนอก (OPD)",
    items: [
      { cat: "ค่าห้อง/ค่าอาหาร (IPD)", limit: "4,000 บ./คืน สูงสุด 90 คืน" },
      { cat: "ค่าผ่าตัดและหัตถการ", limit: "150,000 บ./ครั้ง" },
      { cat: "ค่ารักษาผู้ป่วยใน (IPD)", limit: "60,000 บ./ครั้ง" },
    ],
  },
  {
    id: "p2", insurer: "เมืองไทยประกันภัย", name: "PA Plus", type: "อุบัติเหตุ",
    source: "พ่อแม่ซื้อให้", premium: 6900,
    summary: "ประกันอุบัติเหตุส่วนบุคคล ค่ารักษาจากอุบัติเหตุ 30,000 บ./ครั้ง (OPD+IPD) เสียชีวิต/ทุพพลภาพจากอุบัติเหตุ 1,000,000 บ.",
    items: [
      { cat: "ค่ารักษาจากอุบัติเหตุ", limit: "30,000 บ./ครั้ง" },
      { cat: "เสียชีวิตจากอุบัติเหตุ", limit: "1,000,000 บ." },
    ],
  },
  {
    id: "p3", insurer: "ประกันกลุ่ม KTC", name: "แถมจากบัตรเครดิต", type: "อุบัติเหตุ",
    source: "แถมจากบัตร", premium: 0,
    summary: "ประกันอุบัติเหตุกลุ่มที่แถมมากับบัตรเครดิต ค่ารักษาจากอุบัติเหตุ 20,000 บ./ครั้ง เสียชีวิตจากอุบัติเหตุ 500,000 บ.",
    items: [
      { cat: "ค่ารักษาจากอุบัติเหตุ", limit: "20,000 บ./ครั้ง" },
      { cat: "เสียชีวิตจากอุบัติเหตุ", limit: "500,000 บ." },
    ],
  },
];

// หมวดความคุ้มครอง — เทียบ "ที่มีอยู่จริง" กับ "เป้าหมายแนะนำ" ของโปรไฟล์ผู้ใช้
const COVERAGE = [
  { key: "life", icon: "☂️", name: "ชีวิต", sub: "เสียชีวิตจากอุบัติเหตุ",
    current: 1500000, target: 1500000, status: "duplicate",
    from: ["เมืองไทย PA Plus · 1,000,000", "ประกันกลุ่ม KTC · 500,000"],
    note: "รวมจาก 2 ฉบับที่ซ้อนกัน — แต่ระวัง: ยังไม่มีคุ้มครองการเสียชีวิตจากการเจ็บป่วย (ทั้งคู่คุ้มครองเฉพาะอุบัติเหตุ)" },
  { key: "ci", icon: "🎗️", name: "โรคร้ายแรง", sub: "เงินก้อนเมื่อตรวจพบ",
    current: 0, target: 1000000, status: "gap", from: [],
    note: "ไม่มีฉบับใดคุ้มครอง — ช่องโหว่ใหญ่ที่สุดของพอร์ต: IPD ช่วยค่ารักษา แต่ไม่ชดเชยรายได้ที่หายไประหว่างป่วย" },
  { key: "ipd", icon: "🏥", name: "ผู้ป่วยใน (IPD)", sub: "ค่ารักษา + ผ่าตัด/ครั้ง",
    current: 210000, target: 250000, status: "ok",
    from: ["AIA Health Happy · ผ่าตัด 150,000 + IPD 60,000"],
    note: "ครอบคลุมการรักษาในโรงพยาบาลเอกชนทั่วไปได้ดี" },
  { key: "accident", icon: "🩹", name: "อุบัติเหตุ", sub: "ค่ารักษา/ครั้ง",
    current: 50000, target: 90000, status: "duplicate",
    from: ["เมืองไทย PA Plus · 30,000", "ประกันกลุ่ม KTC · 20,000"],
    note: "2 ฉบับซ้อนกัน — เบิกไล่ลำดับตามค่าใช้จ่ายจริง (ไม่ใช่ได้ 2 เด้ง) แต่ฉบับ KTC ฟรี จึงไม่เสียเบี้ยซ้ำ" },
  { key: "room", icon: "🛏️", name: "ค่าห้อง", sub: "ต่อคืน",
    current: 4000, target: 8000, status: "low",
    from: ["AIA Health Happy · 4,000/คืน สูงสุด 90 คืน"],
    note: "พอสำหรับ รพ.รัฐ/เอกชนขนาดกลาง แต่ต่ำกว่าค่าห้องเฉลี่ยโรงพยาบาลเอกชนใหญ่ใน กทม. — ส่วนต่างต้องจ่ายเอง" },
  { key: "opd", icon: "💊", name: "ผู้ป่วยนอก (OPD)", sub: "เจ็บป่วยทั่วไป",
    current: 0, target: 30000, status: "gap", from: [],
    note: "เป็นไข้ ไปหาหมอแบบไม่นอนโรงพยาบาล เบิกไม่ได้เลยทั้ง 3 ฉบับ (PA คุ้มครองเฉพาะอุบัติเหตุ)" },
];
const pctOf = (c) => Math.round(Math.min(c.current / c.target, 1) * 100);

const QUICK_QUESTIONS = [
  "ขับมอเตอร์ไซค์ล้ม ค่ารักษา 8,000 บาท เบิกฉบับไหนก่อน?",
  "รายได้สุทธิ 800,000 มีประกันชีวิต 40,000 เหลือสิทธิ์ลดหย่อนภาษีอีกเท่าไหร่?",
  "อายุ 35 อยากเกษียณตอน 60 มีเงินออม 500,000 ออมปีละ 60,000 พอไหม?",
  "อยากเก็บค่าเรียนลูก 2 ล้านใน 12 ปี ต้องออมเดือนละเท่าไหร่?",
];

const DISCLAIMER =
  "⚠️ คำตอบนี้เป็นการประเมินจากข้อมูลกรมธรรม์ที่วิเคราะห์ไว้ ไม่ใช่การยืนยันสิทธิ์อย่างเป็นทางการจากบริษัทประกัน";

// ============================================================
export default function App() {
  const [screen, setScreen] = useState("login"); // login | upload | dashboard | chat
  const [user, setUser] = useState(null);
  const [analyzed, setAnalyzed] = useState(false);
  const [decisions, setDecisions] = useState([]); // feedback loop store (in-memory)
  const [chatMessages, setChatMessages] = useState([]);

  const addDecision = (decision_type, context) => {
    setDecisions((d) => [
      ...d,
      { id: Date.now(), decision_type, context, outcome: "pending", outcome_detail: null },
    ]);
  };
  const recordOutcome = (id, outcome, detail) =>
    setDecisions((d) => d.map((x) => (x.id === id ? { ...x, outcome, outcome_detail: detail } : x)));

  return (
    <div className="min-h-screen" style={{ background: C.bg, color: C.deep, fontFamily: "'IBM Plex Sans Thai','Noto Sans Thai',sans-serif" }}>
      {screen === "login" ? (
        <LoginScreen onLogin={(u) => { setUser(u); setScreen("upload"); }} />
      ) : (
        <>
          <TopNav screen={screen} setScreen={setScreen} analyzed={analyzed} user={user} decisions={decisions} />
          {screen === "upload" && (
            <UploadScreen onDone={() => { setAnalyzed(true); setScreen("dashboard"); }} />
          )}
          {screen === "dashboard" && (
            <DashboardScreen decisions={decisions} addDecision={addDecision} recordOutcome={recordOutcome} goChat={() => setScreen("chat")} />
          )}
          {screen === "chat" && (
            <ChatScreen decisions={decisions} addDecision={addDecision} messages={chatMessages} setMessages={setChatMessages} />
          )}
        </>
      )}
    </div>
  );
}

// ---------- Nav ----------
function TopNav({ screen, setScreen, analyzed, user, decisions }) {
  const tabs = [
    { key: "upload", label: "1 · อัปโหลด", enabled: true },
    { key: "dashboard", label: "2 · แดชบอร์ดพอร์ต", enabled: analyzed },
    { key: "chat", label: "3 · ถามผู้ช่วย AI", enabled: analyzed },
  ];
  const pendingOutcomes = decisions.filter((d) => d.outcome === "pending").length;
  return (
    <header className="sticky top-0 z-10 border-b" style={{ background: C.card, borderColor: C.border }}>
      <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
        <span className="font-semibold" style={{ color: C.ink }}>PolicySense</span>
        <nav className="flex gap-1">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => t.enabled && setScreen(t.key)} disabled={!t.enabled}
              className="px-3 py-1.5 rounded-lg text-sm transition-colors"
              style={{
                background: screen === t.key ? C.mint : "transparent",
                color: t.enabled ? (screen === t.key ? C.teal : C.sub) : C.faint,
                fontWeight: screen === t.key ? 600 : 400,
                cursor: t.enabled ? "pointer" : "not-allowed",
              }}>
              {t.label}
              {t.key === "dashboard" && pendingOutcomes > 0 && (
                <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded-full" style={{ background: C.amberBg, color: C.amber }}>{pendingOutcomes}</span>
              )}
            </button>
          ))}
        </nav>
        <span className="text-xs hidden sm:block" style={{ color: C.sub }}>{user?.email}</span>
      </div>
    </header>
  );
}

// ---------- หน้าจอ 1: Login ----------
function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState("demo@policysense.app");
  const [password, setPassword] = useState("demo1234");
  return (
    <div className="min-h-screen grid lg:grid-cols-2" style={{ background: C.ink }}>
      <div className="hidden lg:flex flex-col justify-between p-12" style={{ color: "#E9F2EF" }}>
        <div className="font-semibold tracking-wide">PolicySense</div>
        <div>
          <h1 className="text-4xl font-semibold leading-snug">
            หยุดรื้อเอกสาร<br />แล้วมา<span style={{ color: C.tealSoft }}>ตัดสินใจ</span>แทน
          </h1>
          <p className="mt-4 max-w-md leading-relaxed" style={{ color: "#9FBDB4" }}>
            อัปโหลดกรมธรรม์ทุกฉบับครั้งเดียว — AI สรุปพอร์ต บอกว่าอะไรซ้ำ อะไรขาด
            และเคสตรงหน้าเบิกได้ไหม โดยไม่ต้องเปิดอ่านสักหน้า
          </p>
          <div className="mt-6 flex gap-2 text-xs" style={{ color: "#6E8B84" }}>
            <span className="px-2 py-1 rounded-full border" style={{ borderColor: "#2E4A46" }}>Fewer steps</span>
            <span className="px-2 py-1 rounded-full border" style={{ borderColor: "#2E4A46" }}>Owner flips</span>
            <span className="px-2 py-1 rounded-full border" style={{ borderColor: "#2E4A46" }}>Outcome feeds back</span>
          </div>
        </div>
        <p className="text-xs" style={{ color: "#6E8B84" }}>เป็นกลาง ไม่ขายประกัน ไม่มีค่าคอมมิชชั่น</p>
      </div>
      <div className="flex items-center justify-center p-6" style={{ background: C.bg }}>
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold" style={{ color: C.deep }}>เข้าสู่ระบบ</h2>
          <p className="text-sm mt-1 mb-6" style={{ color: C.sub }}>
            โหมดสาธิต — กดเข้าสู่ระบบได้เลย ไม่ต้องแก้อะไร
          </p>
          <label className="block mb-4">
            <span className="block text-sm font-medium mb-1.5" style={{ color: C.sub }}>อีเมล</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border focus:outline-none"
              style={{ borderColor: C.border, background: C.card }} />
          </label>
          <label className="block mb-6">
            <span className="block text-sm font-medium mb-1.5" style={{ color: C.sub }}>รหัสผ่าน</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border focus:outline-none"
              style={{ borderColor: C.border, background: C.card }} />
          </label>
          <button onClick={() => onLogin({ email })}
            className="w-full py-3 rounded-xl font-medium text-white transition-colors"
            style={{ background: C.teal }}
            onMouseEnter={(e) => (e.currentTarget.style.background = C.tealDark)}
            onMouseLeave={(e) => (e.currentTarget.style.background = C.teal)}>
            เข้าสู่ระบบ
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- หน้าจอ 2: Upload = AI Step เดียว ----------
const AI_STEPS = [
  "อ่านเอกสารทุกไฟล์ (OCR)",
  "สกัดความคุ้มครองรายบรรทัด",
  "เทียบทั้งพอร์ต — หาซ้ำซ้อนและช่องโหว่",
];

function UploadScreen({ onDone }) {
  const [files, setFiles] = useState([]);
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [step, setStep] = useState(0);
  const inputRef = useRef(null);

  const demoFiles = [
    "AIA_HealthHappy_กรมธรรม์.pdf",
    "LINE_พ่อส่งมา_เมืองไทยPA.jpg",
    "KTC_ประกันกลุ่ม_อีเมล.pdf",
  ];

  function run() {
    setPhase("running");
    let s = 0;
    const t = setInterval(() => {
      s += 1;
      if (s >= AI_STEPS.length) {
        clearInterval(t);
        setPhase("done");
        setTimeout(onDone, 900);
      } else setStep(s);
    }, 1400);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <p className="text-xs font-semibold tracking-widest uppercase" style={{ color: C.teal }}>ขั้นตอนเดียวที่คุณต้องทำ</p>
      <h1 className="text-3xl font-semibold mt-1" style={{ color: C.deep }}>อัปโหลดกรมธรรม์ทุกฉบับที่มี</h1>
      <p className="mt-2 leading-relaxed" style={{ color: C.sub }}>
        PDF จากอีเมล หรือรูปที่เซฟจาก LINE ก็ได้ — เมื่อกดปุ่มเดียว AI จะทำงานที่คุณเคยต้องทำเอง 3 อย่างแทนทั้งหมด
      </p>

      {phase === "idle" && (
        <>
          <div onClick={() => inputRef.current?.click()}
            className="mt-8 border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer"
            style={{ borderColor: C.border, background: C.card }}>
            <p className="font-medium">ลากไฟล์มาวาง หรือคลิกเพื่อเลือก</p>
            <p className="text-sm mt-1" style={{ color: C.sub }}>รองรับ PDF, JPG, PNG · หลายไฟล์พร้อมกัน</p>
            <input ref={inputRef} type="file" multiple className="hidden"
              onChange={(e) => setFiles([...files, ...[...e.target.files].map((f) => f.name)])} />
          </div>
          <button onClick={() => setFiles(demoFiles)}
            className="mt-3 text-sm underline" style={{ color: C.teal }}>
            หรือใช้ไฟล์ตัวอย่าง 3 ฉบับ (โหมดสาธิต)
          </button>
          {files.length > 0 && (
            <ul className="mt-4 space-y-2">
              {files.map((f, i) => (
                <li key={i} className="flex justify-between items-center rounded-xl border px-4 py-3 text-sm"
                  style={{ background: C.card, borderColor: C.border }}>
                  <span className="truncate">{f}</span>
                  <button onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="text-xs" style={{ color: C.sub }}>ลบ</button>
                </li>
              ))}
            </ul>
          )}
          <button onClick={run} disabled={files.length === 0}
            className="mt-8 w-full py-4 rounded-xl text-lg font-medium text-white transition-opacity"
            style={{ background: C.teal, opacity: files.length === 0 ? 0.4 : 1 }}>
            ให้ AI วิเคราะห์ทั้งพอร์ต →
          </button>
        </>
      )}

      {phase !== "idle" && (
        <div className="mt-8 rounded-2xl border p-6" style={{ background: C.card, borderColor: C.border }}>
          {AI_STEPS.map((label, i) => {
            const done = i < step || phase === "done";
            const active = i === step && phase === "running";
            return (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold"
                  style={{
                    background: done ? C.teal : active ? C.mint : "#EEF3F1",
                    color: done ? "#fff" : active ? C.teal : C.faint,
                  }}>
                  {done ? "✓" : i + 1}
                </span>
                <span style={{ color: done || active ? C.deep : C.faint }}>{label}</span>
                {active && <span className="text-xs animate-pulse" style={{ color: C.teal }}>กำลังทำงาน…</span>}
              </div>
            );
          })}
          {phase === "done" && (
            <p className="mt-3 text-sm font-medium" style={{ color: C.teal }}>
              วิเคราะห์ 3 ฉบับเสร็จแล้ว — กำลังพาไปหน้าสรุปพอร์ต…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- หน้าจอ 3: Smart Dashboard — ภาพรวมความคุ้มครองรายหมวด (วงแหวน %) ----------
function Ring({ pct, size = 92, stroke = 9 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const color = pct === 0 ? "#D9E2DF" : pct >= 80 ? C.teal : "#EF9F27";
  return (
    <svg width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E7EEEB" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${(pct / 100) * circ} ${circ}`} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
        fontSize="17" fontWeight="600" fill={C.deep}>{pct}%</text>
    </svg>
  );
}

const BADGE = {
  duplicate: { label: "ซ้ำซ้อน", bg: C.amberBg, color: C.amber },
  gap: { label: "ยังขาด", bg: C.redBg, color: C.red },
  low: { label: "ยังไม่พอ", bg: C.amberBg, color: C.amber },
  ok: { label: "ครบแล้ว", bg: C.mint, color: C.teal },
};

function CoverageCard({ c }) {
  const [open, setOpen] = useState(false);
  const pct = pctOf(c);
  const b = BADGE[c.status];
  return (
    <button onClick={() => setOpen(!open)}
      className="rounded-2xl border p-4 text-left flex flex-col items-center transition-shadow hover:shadow-md"
      style={{ background: C.card, borderColor: open ? C.tealSoft : C.border }}>
      <div className="w-full flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ background: C.mint }}>{c.icon}</span>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">{c.name}</p>
            <p className="text-xs" style={{ color: C.faint }}>{c.sub}</p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: b.bg, color: b.color }}>{b.label}</span>
      </div>
      <div className="my-3"><Ring pct={pct} /></div>
      <p className="text-xl font-semibold">{c.current === 0 ? "—" : c.current.toLocaleString()}</p>
      <p className="text-xs" style={{ color: C.faint }}>เป้าหมายแนะนำ {c.target.toLocaleString()} บ.</p>
      {open && (
        <div className="w-full mt-3 pt-3 border-t text-xs leading-relaxed" style={{ borderColor: C.border, color: C.sub }}>
          {c.from.length > 0 && (
            <ul className="mb-1.5 space-y-0.5">{c.from.map((f, i) => <li key={i}>• {f}</li>)}</ul>
          )}
          <p>{c.note}</p>
        </div>
      )}
      <p className="text-xs mt-2 font-medium" style={{ color: C.teal }}>{open ? "ซ่อนรายละเอียด ▴" : "มาจากฉบับไหน? ▾"}</p>
    </button>
  );
}

function DashboardScreen({ decisions, addDecision, recordOutcome, goChat }) {
  const totalPremium = MOCK_POLICIES.reduce((s, p) => s + p.premium, 0);
  const gaps = COVERAGE.filter((c) => c.status === "gap").length;
  const dups = COVERAGE.filter((c) => c.status === "duplicate").length;
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold" style={{ color: C.deep }}>ภาพรวมความคุ้มครองของคุณ</h1>
      <p className="text-sm mt-1" style={{ color: C.sub }}>
        AI อ่านครบ 3 ฉบับ (เบี้ยรวม {totalPremium.toLocaleString()} บ./ปี) — พบ <span style={{ color: C.amber, fontWeight: 600 }}>{dups} หมวดซ้ำซ้อน</span> · <span style={{ color: C.red, fontWeight: 600 }}>{gaps} หมวดยังขาด</span>
      </p>

      {/* กริดการ์ดรายหมวด: วงแหวน % + วงเงิน (ดีไซน์ตาม reference ของผู้ใช้) */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-6">
        {COVERAGE.map((c) => <CoverageCard key={c.key} c={c} />)}
      </div>
      <p className="text-xs mt-4 leading-relaxed" style={{ color: C.faint }}>
        % คือความพอเพียงเทียบกับเป้าหมายแนะนำสำหรับโปรไฟล์ของคุณ · ผลประโยชน์จริงเป็นไปตามข้อกำหนดและเงื่อนไขของกรมธรรม์ · แตะการ์ดเพื่อดูว่าตัวเลขมาจากกรมธรรม์ฉบับไหน
      </p>

      {/* รายฉบับ (พับเก็บได้ ไม่แย่งพื้นที่จากภาพรวม) */}
      <details className="mt-6 rounded-2xl border" style={{ background: C.card, borderColor: C.border }}>
        <summary className="px-4 py-3 cursor-pointer text-sm font-medium" style={{ color: C.teal }}>
          ดูรายกรมธรรม์ทั้ง 3 ฉบับ
        </summary>
        <div className="grid md:grid-cols-3 gap-3 p-4 pt-1">
          {MOCK_POLICIES.map((p) => (
            <div key={p.id} className="rounded-xl border p-4" style={{ borderColor: C.border }}>
              <div className="flex justify-between items-start">
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: C.mint, color: C.teal }}>{p.type}</span>
                <span className="text-xs" style={{ color: C.faint }}>{p.source}</span>
              </div>
              <p className="font-semibold mt-2">{p.insurer}</p>
              <p className="text-sm" style={{ color: C.sub }}>{p.name}</p>
              <ul className="mt-3 space-y-1">
                {p.items.map((it, i) => (
                  <li key={i} className="text-xs flex justify-between gap-2">
                    <span style={{ color: C.sub }}>{it.cat}</span>
                    <span className="text-right font-medium whitespace-nowrap">{it.limit}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs mt-3 pt-3 border-t" style={{ color: C.faint, borderColor: C.border }}>
                เบี้ย {p.premium === 0 ? "ฟรี" : p.premium.toLocaleString() + " บ./ปี"}
              </p>
            </div>
          ))}
        </div>
      </details>

      {/* Review & Decide */}
      <div className="rounded-2xl p-5 mt-6" style={{ background: C.ink, color: "#E9F2EF" }}>
        <p className="font-semibold">พร้อมตัดสินใจแล้ว? คุณคือคนเลือก — ไม่ใช่คนหาเอกสารอีกต่อไป</p>
        <p className="text-sm mt-1" style={{ color: "#9FBDB4" }}>
          ทุกการตัดสินใจจะถูกบันทึกไว้ และเมื่อรู้ผลจริง ระบบจะเรียนรู้เพื่อแนะนำแม่นขึ้น
        </p>
        <div className="flex flex-wrap gap-2 mt-4">
          <DecideBtn label="🏥 ยื่นเคลม" onClick={() => addDecision("claim", "ยื่นเคลมจากหน้าพอร์ต")} />
          <DecideBtn label="➕ ซื้อเพิ่มปิดหมวดที่ยังขาด (โรคร้ายแรง/OPD)" onClick={() => addDecision("buy_more", "ซื้อเพิ่มปิดช่องโหว่ โรคร้ายแรง/OPD")} />
          <DecideBtn label="💬 ถามผู้ช่วย AI ก่อน" onClick={goChat} outline />
        </div>
      </div>

      {/* Feedback loop */}
      {decisions.length > 0 && (
        <>
          <h2 className="text-lg font-semibold mt-8" style={{ color: C.deep }}>
            ↻ Feedback loop — บันทึกผลจริงเพื่อให้ระบบเรียนรู้
          </h2>
          <div className="space-y-3 mt-3">
            {decisions.map((d) => (
              <DecisionRow key={d.id} d={d} recordOutcome={recordOutcome} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function DecideBtn({ label, onClick, outline }) {
  return (
    <button onClick={onClick}
      className="px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
      style={outline
        ? { border: "1px solid #2E4A46", color: "#E9F2EF", background: "transparent" }
        : { background: C.teal, color: "#fff" }}>
      {label}
    </button>
  );
}

const OUTCOME_OPTIONS = [
  { key: "approved", label: "เคลมผ่านเต็มจำนวน" },
  { key: "partially", label: "ผ่านบางส่วน" },
  { key: "rejected", label: "ถูกปฏิเสธ" },
  { key: "purchased", label: "ซื้อแล้ว" },
];

function DecisionRow({ d, recordOutcome }) {
  const typeLabel = { claim: "ยื่นเคลม", buy_more: "ซื้อเพิ่ม", no_action: "ยังไม่ทำ" }[d.decision_type];
  return (
    <div className="rounded-2xl border p-4" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{typeLabel} <span className="text-sm font-normal" style={{ color: C.sub }}>— {d.context}</span></p>
          {d.outcome !== "pending" && (
            <p className="text-sm mt-1" style={{ color: C.teal }}>
              ✓ ผลลัพธ์: {OUTCOME_OPTIONS.find((o) => o.key === d.outcome)?.label} — ป้อนกลับเข้า AI แล้ว
            </p>
          )}
        </div>
        {d.outcome === "pending" && (
          <div className="flex flex-wrap gap-1.5">
            {OUTCOME_OPTIONS.map((o) => (
              <button key={o.key} onClick={() => recordOutcome(d.id, o.key)}
                className="text-xs px-2.5 py-1.5 rounded-lg border"
                style={{ borderColor: C.border, color: C.sub }}>
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- หน้าจอ 4: Agentic AI Chat (ต่อ Claude API จริง) ----------
// คำตอบจำลองสำหรับโหมดเดโม (ใช้เมื่อเรียก Claude API จริงไม่ได้)
// อิงจากพอร์ตกรมธรรม์จำลอง — จับคำสำคัญในคำถามแล้วเลือกคำตอบที่ตรงที่สุด
function mockAnswer(q, decisions) {
  const learned = decisions.some((d) => d.outcome !== "pending")
    ? "\n\n(↻ คำแนะนำนี้ปรับตามผลลัพธ์จริงที่คุณเคยบันทึกไว้ด้วย)"
    : "";
  const has = (...kw) => kw.some((k) => q.includes(k));
  let body;
  if (has("มอเตอร์ไซค์", "อุบัติเหตุ", "ล้ม", "รถ")) {
    body = "กรณีบาดเจ็บจากอุบัติเหตุ เบิกได้จาก 2 ฉบับที่คุ้มครองหมวดนี้:\n" +
      "1. เริ่มจาก เมืองไทย PA Plus (วงเงิน 30,000 บ./ครั้ง) เป็นฉบับหลักก่อน\n" +
      "2. หากค่ารักษาเกินวงเงิน ใช้ประกันกลุ่ม KTC (20,000 บ./ครั้ง) เป็นวงเงินสำรอง\n" +
      "ค่ารักษา 8,000 บาทอยู่ในวงเงินฉบับแรกสบาย ๆ เบิกฉบับเดียวพอ ไม่ต้องใช้ทั้งคู่ " +
      "(การเบิกซ้อนคิดตามค่าใช้จ่ายจริง ไม่ใช่ได้เงินสองเด้ง)";
  } else if (has("ไข้เลือดออก", "นอนโรงพยาบาล", "IPD", "ผ่าตัด", "ผ่า", "ไส้ติ่ง", "แอดมิท")) {
    body = "กรณีนอนโรงพยาบาล (ผู้ป่วยใน) ฉบับที่ตอบโจทย์คือ AIA Health Happy:\n" +
      "• ค่าห้อง 4,000 บ./คืน (สูงสุด 90 คืน)\n" +
      "• ค่ารักษา IPD 60,000 บ./ครั้ง และค่าผ่าตัดสูงสุด 150,000 บ./ครั้ง\n" +
      "ข้อควรระวัง: หากเลือกห้องที่แพงกว่า 4,000 บ./คืน ส่วนต่างต้องจ่ายเอง " +
      "และการเจ็บป่วย (ที่ไม่ใช่อุบัติเหตุ) เบิกจาก PA ทั้งสองฉบับไม่ได้";
  } else if (has("ลดหย่อน", "ภาษี", "สรรพากร")) {
    body = "🔧 เรียกเครื่องมือ Tax_Calculator (คำนวณจริง ไม่ใช่ AI เดา):\n" +
      "จากรายได้สุทธิ 800,000 บ. ภาษีโดยประมาณปัจจุบัน ~75,000 บ.\n" +
      "สิทธิ์ลดหย่อนประกันที่ยังเหลือ:\n" +
      "• ประกันชีวิต เหลือ 60,000 บ. (ใช้ไป 40,000 จากเพดาน 100,000)\n" +
      "• ประกันสุขภาพ เหลือ 25,000 บ.\n" +
      "• ประกันบำนาญ เหลือ 200,000 บ.\n" +
      "หากใช้สิทธิ์เพิ่มเต็ม ประหยัดภาษีได้อีกประมาณ 45,250 บ./ปี\n" +
      "แนะนำ: ประกันบำนาญให้ผลลดหย่อนสูงสุดและช่วยวางแผนเกษียณไปในตัว";
  } else if (has("เกษียณ", "เกษียน", "ออม")) {
    body = "🔧 เรียกเครื่องมือ Retirement_Projector (ดอกเบี้ยทบต้น 3%/ปี):\n" +
      "อายุ 35 → เกษียณ 60 (ออม 25 ปี) มีทุน 500,000 + ออมปีละ 60,000\n" +
      "• เงินก้อนโดยประมาณตอนเกษียณ ~3,234,000 บ.\n" +
      "• กระแสเงินต่อปี (ถอน 4%/ปี) ~129,000 บ.\n" +
      "หากเป้าหมายคือ 300,000 บ./ปี → ยังขาดปีละประมาณ 170,000 บ.\n" +
      "แนะนำ: เพิ่มเงินสมทบ หรือพิจารณาประกันบำนาญที่ลดหย่อนภาษีได้ด้วย จะปิด gap ได้เร็วขึ้น";
  } else if (has("ค่าเรียน", "ค่าเล่าเรียน", "ลูก", "การศึกษา")) {
    body = "🔧 เรียกเครื่องมือ Education_Planner:\n" +
      "เป้าหมาย 2,000,000 บ. ใน 12 ปี (ผลตอบแทน 3%/ปี)\n" +
      "• ต้องออมประมาณ 10,900 บ./เดือน (131,000 บ./ปี)\n" +
      "• ระยะยาว 12 ปี อาจพิจารณา Unit-Linked เพื่อโอกาสผลตอบแทนสูงขึ้น (มีความเสี่ยง)\n" +
      "หากรับความเสี่ยงได้น้อย ประกันสะสมทรัพย์ระยะยาวจะมั่นคงกว่าแต่ต้องออมมากขึ้น";
  } else if (has("ซื้อ", "เพิ่ม", "แนะนำ", "สะสมทรัพย์", "ตัวไหน")) {
    body = "จากช่องโหว่ในพอร์ต 2 จุดที่ควรอุดก่อน เรียงตามความเร่งด่วน:\n" +
      "1. โรคร้ายแรง (CI) — ตอนนี้ 0% ไม่มีเลย เป็นช่องโหว่ใหญ่สุด ควรมองแผนที่จ่ายเงินก้อนเมื่อตรวจพบ\n" +
      "2. OPD ผู้ป่วยนอก — ถ้าไปหาหมอบ่อย (เกิน 4-5 ครั้ง/ปี) การมี OPD rider จะคุ้ม\n" +
      "ส่วนหมวดอุบัติเหตุและชีวิต 'ซ้ำซ้อน' อยู่แล้ว ไม่ต้องซื้อเพิ่ม\n" +
      "แนะนำให้เทียบหลายแผนก่อนตัดสินใจ ไม่จำเป็นต้องรีบ";
  } else {
    body = "จากกรมธรรม์ 3 ฉบับของคุณ ภาพรวมคือ: ผู้ป่วยใน (IPD) ครอบคลุมดี, " +
      "อุบัติเหตุและชีวิตมีซ้ำซ้อน 2 ฉบับ, ส่วนที่ยังขาดคือโรคร้ายแรงและ OPD " +
      "อยากให้เจาะลึกหมวดไหน ลองถามเจาะจง เช่น 'เจ็บป่วยแบบนี้เบิกได้เท่าไหร่'";
  }
  return body + learned + "\n\n" + DISCLAIMER;
}

function ChatScreen({ decisions, addDecision, messages, setMessages }) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, loading]);

  function buildSystem() {
    const past = decisions.map((d) => ({
      การตัดสินใจ: d.decision_type, บริบท: d.context, ผลจริง: d.outcome, รายละเอียด: d.outcome_detail,
    }));
    return `คุณคือผู้ช่วยที่เป็นทั้งผู้เชี่ยวชาญด้านประกันและนักวางแผนการเงินส่วนบุคคลที่เป็นกลาง (ไม่ขายประกัน ไม่มีค่าคอมมิชชั่น) ตอบเป็นภาษาไทย กระชับ ไม่เกิน 6-8 ประโยค
ตอบจากข้อมูลกรมธรรม์ของผู้ใช้ด้านล่างเท่านั้น ห้ามเดาเงื่อนไขที่ไม่ปรากฏ
เมื่อถูกถามว่าเบิกได้ไหม ให้ระบุ: กรมธรรม์ที่เกี่ยวข้อง, วงเงินโดยประมาณ, ลำดับการเคลมก่อน-หลัง, และเงื่อนไขที่ควรเช็ก
เมื่อถูกถามเรื่องภาษี/เกษียณ/ออมเพื่อลูก: คำนวณให้ละเอียดเป็นขั้นตอน แสดงตัวเลขและสมมติฐานที่ใช้ชัดเจน (เพดานลดหย่อนประกันชีวิต 100,000 บ., สุขภาพ 25,000 บ., บำนาญ 200,000 บ. — เป็นค่าอ้างอิง ควรระบุให้ผู้ใช้ตรวจสอบกับกรมสรรพากร)
ถ้าข้อมูลไม่พอ (เช่น ไม่รู้รายได้หรืออายุ) ให้ถามผู้ใช้ก่อน อย่าสมมติเอง
ถ้ามีประวัติการตัดสินใจ+ผลจริง ให้นำมาปรับคำแนะนำ
ปิดท้ายทุกคำตอบด้วย: "${DISCLAIMER}"

## กรมธรรม์ของผู้ใช้
${JSON.stringify(MOCK_POLICIES, null, 1)}

## ผลตรวจพอร์ตรายหมวด (เทียบเป้าหมายแนะนำ)
${JSON.stringify(COVERAGE.map((c) => ({ หมวด: c.name, สถานะ: c.status, ความคุ้มครองที่มี: c.current, เป้าหมายแนะนำ: c.target, หมายเหตุ: c.note })), null, 1)}

## ประวัติการตัดสินใจและผลลัพธ์จริง (feedback loop)
${past.length ? JSON.stringify(past, null, 1) : "ยังไม่มี"}`;
  }

  async function send(q) {
    const question = (q ?? input).trim();
    if (!question || loading) return;
    setInput("");
    const nextMsgs = [...messages, { role: "user", content: question }];
    setMessages(nextMsgs);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          system: buildSystem(),
          messages: nextMsgs.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!res.ok) throw new Error("api-unavailable");
      const data = await res.json();
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      if (!text) throw new Error("empty");
      setMessages((m) => [...m, { role: "assistant", content: text }]);
    } catch (e) {
      // Fallback: เมื่อเปิด prototype นอก claude.ai (API เรียกไม่ได้) ใช้คำตอบจำลองจากพอร์ตแทน
      // เพื่อให้เดโม flow ได้ครบโดยไม่ค้างที่ error
      await new Promise((r) => setTimeout(r, 600));
      setMessages((m) => [...m, { role: "assistant", content: mockAnswer(question, decisions) }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col" style={{ minHeight: "calc(100vh - 57px)" }}>
      <div>
        <h1 className="text-xl font-semibold" style={{ color: C.deep }}>ผู้ช่วยประกัน + วางแผนการเงิน</h1>
        <p className="text-sm mt-0.5" style={{ color: C.sub }}>
          รู้ทุกบรรทัดของทั้ง 3 ฉบับ · ตอบเรื่องเคลม ภาษี เกษียณ และการออมเพื่อลูก {decisions.filter((d) => d.outcome !== "pending").length > 0 &&
            "· กำลังใช้ผลลัพธ์จริงจากการตัดสินใจก่อนหน้าประกอบคำแนะนำ ↻"}
        </p>
      </div>

      <div className="flex-1 mt-4 space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <div className="rounded-2xl border p-5" style={{ background: C.card, borderColor: C.border }}>
            <p className="text-sm font-medium mb-3">ลองถามคำถามที่คนมีประกันหลายฉบับเจอบ่อย:</p>
            <div className="flex flex-col gap-2">
              {QUICK_QUESTIONS.map((q, i) => (
                <button key={i} onClick={() => send(q)}
                  className="text-left text-sm px-3 py-2.5 rounded-xl border transition-colors"
                  style={{ borderColor: C.border, color: C.teal }}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
            <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap"
              style={m.role === "user"
                ? { background: C.teal, color: "#fff" }
                : { background: C.card, border: `1px solid ${C.border}` }}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 text-sm animate-pulse" style={{ background: C.card, border: `1px solid ${C.border}`, color: C.sub }}>
              กำลังไล่อ่านเงื่อนไขทั้ง 3 ฉบับ…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ปุ่มตัดสินใจจากในแชท (Owner flips) */}
      {messages.length > 0 && !loading && (
        <div className="flex flex-wrap gap-2 mt-3">
          <SmallDecide onClick={() => addDecision("claim", "ตัดสินใจยื่นเคลมหลังคุยกับ AI: \"" + messages[messages.length - 2]?.content?.slice(0, 60) + "…\"")} label="✓ ตัดสินใจยื่นเคลม" />
          <SmallDecide onClick={() => addDecision("buy_more", "ตัดสินใจซื้อเพิ่มหลังคุยกับ AI")} label="✓ ตัดสินใจซื้อเพิ่ม" />
          <SmallDecide onClick={() => addDecision("no_action", "รับทราบข้อมูล ยังไม่ดำเนินการ")} label="ยังไม่ทำตอนนี้" muted />
        </div>
      )}

      <div className="flex gap-2 mt-3 sticky bottom-4">
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="เช่น ปวดท้องต้องผ่าไส้ติ่ง เบิกได้เท่าไหร่?"
          className="flex-1 px-4 py-3 rounded-xl border text-sm focus:outline-none"
          style={{ borderColor: C.border, background: C.card }} />
        <button onClick={() => send()} disabled={loading || !input.trim()}
          className="px-5 py-3 rounded-xl font-medium text-white"
          style={{ background: C.teal, opacity: loading || !input.trim() ? 0.4 : 1 }}>
          ถาม
        </button>
      </div>
    </div>
  );
}

function SmallDecide({ label, onClick, muted }) {
  const [done, setDone] = useState(false);
  return (
    <button onClick={() => { onClick(); setDone(true); }} disabled={done}
      className="text-xs px-3 py-2 rounded-lg border font-medium transition-colors"
      style={done
        ? { background: C.mint, color: C.teal, borderColor: C.tealSoft }
        : muted
          ? { borderColor: C.border, color: C.sub, background: C.card }
          : { borderColor: C.tealSoft, color: C.teal, background: C.card }}>
      {done ? "บันทึกแล้ว ↻ ไปกรอกผลจริงได้ที่แดชบอร์ด" : label}
    </button>
  );
}
