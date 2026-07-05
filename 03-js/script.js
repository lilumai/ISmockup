// ============================================================
// PolicySense — stage 3: JavaScript behaviour
// Decisions persist in localStorage so they survive page navigation
// between dashboard.html and chat.html (a real backend takes over
// this job in stage 4/5).
// ============================================================

const STORAGE_KEY = "psense_decisions";

function getDecisions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveDecisions(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  updateNavBadge();
}

function addDecision(decision_type, context) {
  const list = getDecisions();
  list.push({ id: Date.now(), decision_type, context, outcome: "pending", outcome_detail: null });
  saveDecisions(list);
  return list;
}

function recordOutcome(id, outcome) {
  const list = getDecisions().map((d) => (d.id === id ? { ...d, outcome } : d));
  saveDecisions(list);
  return list;
}

function updateNavBadge() {
  const pending = getDecisions().filter((d) => d.outcome === "pending").length;
  document.querySelectorAll(".nav-badge-slot").forEach((slot) => {
    slot.innerHTML = pending > 0 ? `<span class="nav-badge">${pending}</span>` : "";
  });
}

const DECISION_TYPE_LABEL = { claim: "ยื่นเคลม", buy_more: "ซื้อเพิ่ม", no_action: "ยังไม่ทำ" };
const OUTCOME_OPTIONS = [
  { key: "approved", label: "เคลมผ่านเต็มจำนวน" },
  { key: "partially", label: "ผ่านบางส่วน" },
  { key: "rejected", label: "ถูกปฏิเสธ" },
  { key: "purchased", label: "ซื้อแล้ว" },
];

updateNavBadge();

// ---------- upload.html ----------
(function initUpload() {
  const runBtn = document.getElementById("runBtn");
  if (!runBtn) return;

  const demoBtn = document.getElementById("demoBtn");
  const fileInput = document.getElementById("fileInput");
  const dropzone = document.getElementById("dropzone");
  const fileList = document.getElementById("fileList");
  let files = [];

  const DEMO_FILES = [
    "AIA_HealthHappy_กรมธรรม์.pdf",
    "LINE_แชทประกันเมืองไทยPA.jpg",
    "KTC_ประกันบัตรเครดิต_อีเมล.pdf",
  ];

  function renderFiles() {
    fileList.innerHTML = files
      .map(
        (f, i) => `<li><span>${f}</span><button type="button" class="link-btn" data-idx="${i}">ลบ</button></li>`
      )
      .join("");
    runBtn.disabled = files.length === 0;
  }

  dropzone.addEventListener("click", (e) => {
    if (e.target === demoBtn) return;
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    files = files.concat([...fileInput.files].map((f) => f.name));
    renderFiles();
  });

  demoBtn.addEventListener("click", () => {
    files = [...DEMO_FILES];
    renderFiles();
  });

  fileList.addEventListener("click", (e) => {
    const idx = e.target.dataset.idx;
    if (idx === undefined) return;
    files.splice(Number(idx), 1);
    renderFiles();
  });

  runBtn.addEventListener("click", () => {
    document.getElementById("idleSection").hidden = true;
    const progressSection = document.getElementById("progressSection");
    progressSection.hidden = false;
    const steps = [...document.querySelectorAll(".progress-step")];
    let i = 0;
    steps[0].classList.add("active");
    const timer = setInterval(() => {
      steps[i].classList.remove("active");
      steps[i].classList.add("done");
      i += 1;
      if (i >= steps.length) {
        clearInterval(timer);
        document.getElementById("progressDone").hidden = false;
        setTimeout(() => (window.location.href = "dashboard.html"), 900);
      } else {
        steps[i].classList.add("active");
      }
    }, 1200);
  });
})();

// ---------- dashboard.html ----------
(function initDashboard() {
  const feedbackLoop = document.getElementById("feedbackLoop");
  if (!feedbackLoop) return;

  function renderFeedbackLoop() {
    const decisions = getDecisions();
    if (decisions.length === 0) {
      feedbackLoop.innerHTML = "<p><em>ยังไม่มีการตัดสินใจใด ๆ</em></p>";
      return;
    }
    feedbackLoop.innerHTML = decisions
      .map((d) => {
        const typeLabel = DECISION_TYPE_LABEL[d.decision_type] || d.decision_type;
        if (d.outcome !== "pending") {
          const outcomeLabel = OUTCOME_OPTIONS.find((o) => o.key === d.outcome)?.label || d.outcome;
          return `<div class="decision-row">
            <div>
              <p style="margin:0;color:var(--deep)"><strong>${typeLabel}</strong> — <span style="color:var(--sub)">${d.context}</span></p>
              <p style="margin:0.25rem 0 0;color:var(--teal);font-size:0.9rem">✓ ผลลัพธ์: ${outcomeLabel} — ข้อมูลนี้ถูกบันทึกให้ AI แล้ว</p>
            </div>
          </div>`;
        }
        return `<div class="decision-row">
          <div>
            <p style="margin:0;color:var(--deep)"><strong>${typeLabel}</strong> — <span style="color:var(--sub)">${d.context}</span></p>
          </div>
          <div class="outcome-options">
            ${OUTCOME_OPTIONS.map((o) => `<button type="button" data-id="${d.id}" data-outcome="${o.key}">${o.label}</button>`).join("")}
          </div>
        </div>`;
      })
      .join("");
  }

  feedbackLoop.addEventListener("click", (e) => {
    const id = e.target.dataset.id;
    const outcome = e.target.dataset.outcome;
    if (!id || !outcome) return;
    recordOutcome(Number(id), outcome);
    renderFeedbackLoop();
  });

  document.getElementById("claimBtn")?.addEventListener("click", () => {
    addDecision("claim", "ยื่นเคลมค่ารักษาหน้าอกงบด้านอุบัติเหตุ");
    renderFeedbackLoop();
  });
  document.getElementById("buyMoreBtn")?.addEventListener("click", () => {
    addDecision("buy_more", "ซื้อเพิ่มเติมหมวดที่ยังขาด: โรคร้ายแรง/OPD");
    renderFeedbackLoop();
  });

  renderFeedbackLoop();
})();

// ---------- chat.html ----------
const DISCLAIMER =
  "⚠️ คำตอบนี้เป็นการประเมินจากข้อมูลกรมธรรม์ที่วิเคราะห์เท่านั้น ไม่ใช่การยืนยันสิทธิ์อย่างเป็นทางการจากบริษัทประกัน";

function mockAnswer(q, decisions) {
  const learned = decisions.some((d) => d.outcome !== "pending")
    ? "\n\n(↻ คำแนะนำนี้ได้รับการปรับตามผลลัพธ์จริงที่คุณบันทึกไว้แล้ว)"
    : "";
  const has = (...kw) => kw.some((k) => q.includes(k));
  let body;
  if (has("มอเตอร์ไซค์", "อุบัติเหตุ", "ล้ม", "รถ")) {
    body =
      "กรณีค่ารักษาจากอุบัติเหตุ เบิกได้จาก 2 กรมธรรม์ที่คุ้มครองหมวดนี้:\n" +
      "1. เริ่มจาก เมืองไทย PA Plus (วงเงิน 30,000 บ./ครั้ง) เต็มวงเงินหลักก่อน\n" +
      "2. หากค่ารักษาเกินวงเงิน เบิกจาก ประกันบัตรเครดิต KTC (20,000 บ./ครั้ง) เป็นวงเงินสำรอง\n" +
      "ค่ารักษา 8,000 บาทอยู่ในวงเงินกรมธรรม์แรกสบาย ๆ เบิกที่เดียวจบ ไม่ต้องยื่นทั้งคู่ " +
      "(การเบิกซ้อนกันตามค่าใช้จ่ายจริง ไม่ใช่เบิกสองเท่า)";
  } else if (has("เบิกได้เท่าไร", "ค่ารักษาพยาบาล", "IPD", "ค่าห้อง", "เข้าเฝือก", "เย็บแผล")) {
    body =
      "กรณีค่ารักษาโรงพยาบาล (ผู้ป่วยใน) วงเงินที่คุณมีตอนนี้อยู่ที่กรมธรรม์เดียวคือ AIA Health Happy:\n" +
      "• ค่าห้อง 4,000 บ./คืน (สูงสุด 90 คืน)\n" +
      "• ค่ารักษา IPD 60,000 บ./ครั้ง และค่าชดเชยสูงสุด 150,000 บ./ครั้ง\n" +
      "ข้อควรระวัง: หากเลือกห้องที่แพงกว่า 4,000 บ./คืน ส่วนต่างต้องจ่ายเอง " +
      "และการเจ็บป่วย (ที่ไม่ใช่อุบัติเหตุ) เบิกจาก PA ทั้งสองฉบับไม่ได้เลย";
  } else if (has("ลดหย่อน", "ภาษี", "สรรพากร")) {
    body =
      "🧮 เรียกเครื่องมือ Tax_Calculator (คำนวณจริง ไม่ใช่ AI เดา):\n" +
      "จากรายได้สุทธิ 800,000 บ. ภาษีโดยประมาณก่อนหักลด ~75,000 บ.\n" +
      "สิทธิ์ลดหย่อนประกันที่ยังเหลือ:\n" +
      "• ประกันชีวิต เหลือ 60,000 บ. (ใช้ไป 40,000 จากเพดาน 100,000)\n" +
      "• ประกันสุขภาพ เหลือ 25,000 บ.\n" +
      "• ประกันบำนาญ เหลือ 200,000 บ.\n" +
      "หากใช้สิทธิ์เพิ่มเต็ม ประหยัดภาษีได้อีกประมาณ 45,250 บ./ปี\n" +
      "ข้อสังเกต: ประกันบำนาญให้วงเงินลดหย่อนสูงสุดและช่วยวางแผนเกษียณไปพร้อมกัน";
  } else if (has("เกษียณ", "ออม")) {
    body =
      "🧮 เรียกเครื่องมือ Retirement_Projector (ผลตอบแทนสมมติ 3%/ปี):\n" +
      "อายุ 35 → เกษียณ 60 (ออม 25 ปี) มีทุน 500,000 + ออมเดือนละ 60,000\n" +
      "• เงินก้อนโดยประมาณตอนเกษียณ ~3,234,000 บ.\n" +
      "• กระแสเงินสดต่อปี (ถอน 4%/ปี) ~129,000 บ.\n" +
      "หากเป้าหมายคือ 300,000 บ./ปี → ยังขาดต่อปีประมาณ 170,000 บ.\n" +
      "ข้อสังเกต: เพิ่มเงินออมสม่ำเสมอ หรือพิจารณาระบบบำนาญที่ลดหย่อนภาษีได้ด้วย จะปิด gap ได้เร็วขึ้น";
  } else if (has("ค่าเรียน", "ค่าเล่าเรียน", "ลูก", "การศึกษา")) {
    body =
      "🧮 เรียกเครื่องมือ Education_Planner:\n" +
      "เป้าหมาย 2,000,000 บ. ใน 12 ปี (ผลตอบแทนสมมติ 3%/ปี)\n" +
      "• ต้องออมประมาณ 10,900 บ./เดือน (131,000 บ./ปี)\n" +
      "• ระยะยาว 12 ปี อาจพิจารณากองทุน Unit-Linked เพื่อโอกาสผลตอบแทนสูงขึ้น (มีความเสี่ยง)\n" +
      "หากรับความเสี่ยงได้น้อย ควรสะสมระยะยาวจะมั่นคงกว่าแต่ต้องออมมากขึ้น";
  } else if (has("ซื้อ", "เพิ่ม", "แนะนำ", "สะสมทรัพย์", "ตัวแหน")) {
    body =
      "จากช่องโหว่ในกรมธรรม์ 2 จุดที่ควรอุดก่อน เรียงตามความเร่งด่วน:\n" +
      "1. โรคร้ายแรง (CI) — ตอนนี้ 0% ไม่มีเลย ควรพิจารณาให้หนึ่งก้อนคุ้มครองที่เพียงพอเมื่อตรวจพบ\n" +
      "2. OPD ผู้ป่วยนอก — ค่าใช้จ่ายหาหมอทั่วไป (เบี้ยไม่แพง 4-5 พันบาท/ปี) ถ้ามี OPD rider จะคุ้ม\n" +
      "ส่วนหมวดอุบัติเหตุและชีวิต 'ซ้ำซ้อน' อยู่แล้ว ไม่ต้องซื้อเพิ่ม\n" +
      "ข้อสังเกต: เบี้ยหลายฉบับซ้อนกัน ไม่ทำให้ได้ความคุ้มครองที่มากขึ้นจริง";
  } else {
    body =
      "จากกรมธรรม์ 3 ฉบับของคุณ ภาพรวมคือ: ผู้ป่วยใน (IPD) ครอบคลุมดี, " +
      "อุบัติเหตุและชีวิตมีความซ้ำซ้อน 2 จุด, ส่วนที่ยังขาดคือโรคร้ายแรงและ OPD " +
      "อยากให้เจาะลึกหมวดไหน ลองถามเฉพาะเจาะจง เช่น 'เบิกค่ารักษาจากที่ไหนได้บ้าง?'";
  }
  return body + learned + "\n\n" + DISCLAIMER;
}

(function initChat() {
  const chatLog = document.getElementById("chatLog");
  if (!chatLog) return;

  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  let messages = [];

  function renderMessages() {
    if (messages.length === 0) {
      chatLog.innerHTML = "<p><em>ยังไม่มีข้อความ</em></p>";
      return;
    }
    chatLog.innerHTML = messages
      .map((m) => `<div class="bubble ${m.role}">${m.content.replace(/</g, "&lt;")}</div>`)
      .join("");
    chatLog.scrollTop = chatLog.scrollHeight;
    renderDecideRow();
  }

  function renderDecideRow() {
    let row = document.getElementById("decideRow");
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) {
      row?.remove();
      return;
    }
    if (!row) {
      row = document.createElement("div");
      row.id = "decideRow";
      row.style.cssText = "display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.75rem";
      chatLog.after(row);
    }
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const context = "ตัดสินใจโดยยึดตามคำตอบ AI: \"" + (lastUser?.content.slice(0, 60) || "") + "…\"";
    row.innerHTML = `
      <button type="button" class="small-decide" data-type="claim">✓ ตัดสินใจยื่นเคลม</button>
      <button type="button" class="small-decide" data-type="buy_more">✓ ตัดสินใจซื้อเพิ่ม</button>
      <button type="button" class="small-decide muted" data-type="no_action">ยังไม่ทำตอนนี้</button>
    `;
    row.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        addDecision(btn.dataset.type, context);
        row.querySelectorAll("button").forEach((b) => (b.disabled = true));
        btn.classList.add("done");
        btn.textContent = "บันทึกแล้ว ↻ เจอกันอีกทีในหน้าแดชบอร์ด";
      });
    });
  }

  async function send(question) {
    question = (question ?? input.value).trim();
    if (!question) return;
    input.value = "";
    messages.push({ role: "user", content: question });
    renderMessages();
    chatLog.insertAdjacentHTML(
      "beforeend",
      '<div class="bubble assistant" id="loadingBubble">กำลังเปิดอ่านกรมธรรม์ทั้ง 3 ฉบับ…</div>'
    );
    chatLog.scrollTop = chatLog.scrollHeight;
    await new Promise((r) => setTimeout(r, 600));
    document.getElementById("loadingBubble")?.remove();
    messages.push({ role: "assistant", content: mockAnswer(question, getDecisions()) });
    renderMessages();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send();
  });

  document.querySelectorAll(".quick-questions button").forEach((btn) => {
    btn.addEventListener("click", () => send(btn.textContent));
  });

  renderMessages();
})();
