// ============================================================
// PolicySense — stage 5: talk to the API
// Every read/write now goes through fetch() to the Flask JSON API under
// /api/*. The browser holds no state of its own beyond what's on screen —
// a page refresh always re-fetches truth from the server.
// ============================================================

async function apiGet(path) {
  const res = await fetch(path);
  return res.json();
}
async function apiPost(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  return res.json();
}
async function apiPatch(path, body) {
  const res = await fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  return res.json();
}

function paintNavBadge(decisions) {
  const pending = decisions.filter((d) => d.outcome === "pending").length;
  document.querySelectorAll(".nav-badge-slot").forEach((slot) => {
    slot.innerHTML = pending > 0 ? `<span class="nav-badge">${pending}</span>` : "";
  });
}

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
      .map((f, i) => `<li><span>${f}</span><button type="button" class="link-btn" data-idx="${i}">ลบ</button></li>`)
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

  function animateSteps() {
    return new Promise((resolve) => {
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
          resolve();
        } else {
          steps[i].classList.add("active");
        }
      }, 1200);
    });
  }

  runBtn.addEventListener("click", async () => {
    document.getElementById("idleSection").hidden = true;
    document.getElementById("progressSection").hidden = false;
    // the animation is purely cosmetic; the real "analysis" is just the
    // server flipping a flag — but we await both so the API call is never
    // skipped even if someone speeds up the animation later.
    await Promise.all([animateSteps(), apiPost("/api/analyze")]);
    setTimeout(() => (window.location.href = "dashboard.html"), 900);
  });
})();

// ---------- dashboard.html ----------
(function initDashboard() {
  const coverageGrid = document.getElementById("coverageGrid");
  if (!coverageGrid) return;

  const DECISION_TYPE_LABEL_FALLBACK = { claim: "ยื่นเคลม", buy_more: "ซื้อเพิ่ม", no_action: "ยังไม่ทำ" };

  function renderCoverage(coverage) {
    coverageGrid.innerHTML = coverage
      .map(
        (c) => `
      <div class="coverage-card">
        <span class="badge badge-${c.status}">${c.badge_label}</span>
        <svg width="92" height="92">
          <circle cx="46" cy="46" r="41.5" fill="none" stroke="#E7EEEB" stroke-width="9" />
          <circle cx="46" cy="46" r="41.5" fill="none" stroke="${c.ring_color}" stroke-width="9"
            stroke-dasharray="${c.dasharray}" stroke-linecap="round" transform="rotate(-90 46 46)" />
          <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-size="17" font-weight="600">${c.pct}%</text>
        </svg>
        <h3>${c.name}</h3>
        <p class="sub">${c.sub}</p>
        <p class="current">${c.current ? c.current.toLocaleString() : "—"}</p>
        <p class="target">เป้าหมายที่ควรมี ${c.target.toLocaleString()} บ.</p>
        <details>
          <summary>มาจากกรมธรรม์ไหน?</summary>
          ${c.from_.length ? `<ul>${c.from_.map((f) => `<li>${f}</li>`).join("")}</ul>` : ""}
          <p>${c.note}</p>
        </details>
      </div>`
      )
      .join("");
  }

  function renderPolicies(policies) {
    document.getElementById("policyList").innerHTML = policies
      .map(
        (p) => `
      <div class="policy-card">
        <span class="tag">${p.type}</span> <span class="sub" style="font-size:0.75rem">${p.source}</span>
        <h3 style="margin:0.5rem 0 0">${p.insurer} · ${p.name}</h3>
        <ul>${p.items.map((it) => `<li><span>${it.cat}</span><span>${it.limit}</span></li>`).join("")}</ul>
        <p style="border-top:1px solid var(--border);padding-top:0.5rem;font-size:0.8rem">
          เบี้ย ${p.premium === 0 ? "ฟรี" : p.premium.toLocaleString() + " บ./ปี"}
        </p>
      </div>`
      )
      .join("");
  }

  function renderFeedbackLoop(decisions, typeLabel, outcomeOptions) {
    const el = document.getElementById("feedbackLoop");
    if (decisions.length === 0) {
      el.innerHTML = "<p><em>ยังไม่มีการตัดสินใจใด ๆ</em></p>";
      return;
    }
    el.innerHTML = decisions
      .map((d) => {
        const label = typeLabel[d.decision_type] || d.decision_type;
        if (d.outcome !== "pending") {
          const outcomeLabel = outcomeOptions.find((o) => o.key === d.outcome)?.label || d.outcome;
          return `<div class="decision-row"><div>
            <p style="margin:0;color:var(--deep)"><strong>${label}</strong> — <span style="color:var(--sub)">${d.context}</span></p>
            <p style="margin:0.25rem 0 0;color:var(--teal);font-size:0.9rem">✓ ผลลัพธ์: ${outcomeLabel} — ข้อมูลนี้ถูกบันทึกให้ AI แล้ว</p>
          </div></div>`;
        }
        return `<div class="decision-row">
          <div><p style="margin:0;color:var(--deep)"><strong>${label}</strong> — <span style="color:var(--sub)">${d.context}</span></p></div>
          <div class="outcome-options">
            ${outcomeOptions.map((o) => `<button type="button" data-id="${d.id}" data-outcome="${o.key}">${o.label}</button>`).join("")}
          </div>
        </div>`;
      })
      .join("");
  }

  async function loadDashboard() {
    const state = await apiGet("/api/state");
    if (!state.analyzed) {
      window.location.href = "upload.html";
      return;
    }
    document.getElementById("summaryLine").innerHTML =
      `AI อ่านครบ 3 ฉบับ (เบี้ยรวม ${state.total_premium.toLocaleString()} บ./ปี) — ` +
      `พบ <strong style="color:var(--amber)">${state.dup_count} หมวดซ้ำซ้อน</strong> · ` +
      `<strong style="color:var(--red)">${state.gap_count} หมวดยังขาด</strong>`;
    renderCoverage(state.coverage);
    renderPolicies(state.policies);
    renderFeedbackLoop(state.decisions, state.decision_type_label || DECISION_TYPE_LABEL_FALLBACK, state.outcome_options);
    paintNavBadge(state.decisions);
    return state;
  }

  document.getElementById("claimBtn").addEventListener("click", async () => {
    await apiPost("/api/decisions", { decision_type: "claim", context: "ยื่นเคลมค่ารักษาหมวดอุบัติเหตุ" });
    loadDashboard();
  });
  document.getElementById("buyMoreBtn").addEventListener("click", async () => {
    await apiPost("/api/decisions", { decision_type: "buy_more", context: "ซื้อเพิ่มเติมหมวดที่ยังขาด: โรคร้ายแรง/OPD" });
    loadDashboard();
  });
  document.getElementById("feedbackLoop").addEventListener("click", async (e) => {
    const id = e.target.dataset.id;
    const outcome = e.target.dataset.outcome;
    if (!id || !outcome) return;
    await apiPatch(`/api/decisions/${id}`, { outcome });
    loadDashboard();
  });

  loadDashboard();
})();

// ---------- chat.html ----------
(function initChat() {
  const chatLog = document.getElementById("chatLog");
  if (!chatLog) return;

  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const quickQuestionsEl = document.getElementById("quickQuestions");
  let messages = [];

  function renderMessages() {
    if (messages.length === 0) {
      chatLog.innerHTML = "<p><em>ยังไม่มีข้อความ</em></p>";
    } else {
      chatLog.innerHTML = messages
        .map((m) => `<div class="bubble ${m.role}">${m.content.replace(/</g, "&lt;")}</div>`)
        .join("");
      chatLog.scrollTop = chatLog.scrollHeight;
    }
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
    const context = 'ตัดสินใจโดยยึดตามคำตอบ AI: "' + (lastUser?.content.slice(0, 60) || "") + "…\"";
    row.innerHTML = `
      <button type="button" class="small-decide" data-type="claim">✓ ตัดสินใจยื่นเคลม</button>
      <button type="button" class="small-decide" data-type="buy_more">✓ ตัดสินใจซื้อเพิ่ม</button>
      <button type="button" class="small-decide muted" data-type="no_action">ยังไม่ทำตอนนี้</button>
    `;
    row.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", async () => {
        row.querySelectorAll("button").forEach((b) => (b.disabled = true));
        await apiPost("/api/decisions", { decision_type: btn.dataset.type, context });
        btn.classList.add("done");
        btn.textContent = "บันทึกแล้ว ↻ เจอกันอีกทีในหน้าแดชบอร์ด";
        const state = await apiGet("/api/state");
        paintNavBadge(state.decisions);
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

    const res = await apiPost("/api/chat", { question });
    document.getElementById("loadingBubble")?.remove();
    messages.push({ role: "assistant", content: res.content });
    renderMessages();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send();
  });

  async function loadChat() {
    const state = await apiGet("/api/state");
    quickQuestionsEl.innerHTML = state.quick_questions
      .map((q) => `<li><button type="button">${q}</button></li>`)
      .join("");
    quickQuestionsEl.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => send(btn.textContent));
    });
    messages = state.messages;
    renderMessages();
    paintNavBadge(state.decisions);
  }

  loadChat();
})();
