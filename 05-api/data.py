"""Static policy/coverage data and the mock-answer logic for PolicySense.

Stage 4 moved this out of the browser and onto the server. Stage 5 adds one
more thing: an optional real call out to the Claude API (the external
"connector"), with mock_answer() kept as the offline fallback — the same
try/fetch/catch shape as the original React prototype, just server-side.
"""

import json
import math
import os

POLICIES = [
    {
        "id": "p1", "insurer": "AIA", "name": "AIA Health Happy", "type": "สุขภาพ",
        "source": "ถือเอง", "premium": 28500,
        "items": [
            {"cat": "ค่าห้อง/ค่าอาหาร (IPD)", "limit": "4,000 บ./คืน สูงสุด 90 คืน"},
            {"cat": "ค่าชดเชยรายวัน", "limit": "150,000 บ./ครั้ง"},
            {"cat": "ค่ารักษาผู้ป่วยใน (IPD)", "limit": "60,000 บ./ครั้ง"},
        ],
    },
    {
        "id": "p2", "insurer": "เมืองไทยประกันภัย", "name": "PA Plus", "type": "อุบัติเหตุ",
        "source": "แถมจากธนาคาร", "premium": 6900,
        "items": [
            {"cat": "ค่ารักษาอุบัติเหตุ", "limit": "30,000 บ./ครั้ง"},
            {"cat": "เสียชีวิตจากอุบัติเหตุ", "limit": "1,000,000 บ."},
        ],
    },
    {
        "id": "p3", "insurer": "บัตรเครดิต KTC", "name": "ประกันอุบัติเหตุแถมบัตร", "type": "อุบัติเหตุ",
        "source": "แถมบัตร", "premium": 0,
        "items": [
            {"cat": "ค่ารักษาอุบัติเหตุ", "limit": "20,000 บ./ครั้ง"},
            {"cat": "เสียชีวิตจากอุบัติเหตุ", "limit": "500,000 บ."},
        ],
    },
]

COVERAGE = [
    {
        "key": "life", "icon": "🕊️", "name": "ชีวิต", "sub": "เสียชีวิตจากอุบัติเหตุ",
        "current": 1500000, "target": 1500000, "status": "duplicate",
        "from_": ["เมืองไทย PA Plus · 1,000,000", "บัตรเครดิต KTC · 500,000"],
        "note": "รวมกัน 2 กรมธรรม์เกินความจำเป็น — ระวัง: ยังไม่มีความคุ้มครองการเสียชีวิตจากการเจ็บป่วย (ทั้งคู่คุ้มครองเฉพาะอุบัติเหตุ)",
    },
    {
        "key": "ci", "icon": "🏥", "name": "โรคร้ายแรง", "sub": "เงินก้อนเมื่อตรวจพบ",
        "current": 0, "target": 1000000, "status": "gap", "from_": [],
        "note": "ไม่มีกรมธรรม์คุ้มครองเลย — ควรพิจารณาเพิ่มโดยเฉพาะถ้ามีประวัติครอบครัวเป็นโรคร้ายแรง",
    },
    {
        "key": "ipd", "icon": "🛏️", "name": "ผู้ป่วยใน (IPD)", "sub": "ค่ารักษา + ค่าชดเชย/ครั้ง",
        "current": 210000, "target": 250000, "status": "ok",
        "from_": ["AIA Health Happy · ค่าชดเชย 150,000 + IPD 60,000"],
        "note": "ครอบคลุมการรักษาโรคทั่วไปได้ดีในระดับหนึ่งแล้ว",
    },
    {
        "key": "accident", "icon": "🩹", "name": "อุบัติเหตุ", "sub": "ค่ารักษา/ครั้ง",
        "current": 50000, "target": 90000, "status": "duplicate",
        "from_": ["เมืองไทย PA Plus · 30,000", "บัตรเครดิต KTC · 20,000"],
        "note": "2 กรมธรรม์ซ้อนกัน — อาจเคลมได้ตามจริงเพียงครั้งเดียว (ไม่ใช่ทั้ง 2 ฉบับ) ควรเก็บ KTC ไว้เพราะฟรี ไม่มีค่าใช้จ่ายเพิ่ม",
    },
    {
        "key": "room", "icon": "🛌", "name": "ค่าห้อง", "sub": "ต่อคืน",
        "current": 4000, "target": 8000, "status": "low",
        "from_": ["AIA Health Happy · 4,000/คืน สูงสุด 90 คืน"],
        "note": "ค่าห้องมาตรฐาน รพ.เอกชนขนาดกลางปัจจุบันเฉลี่ยเกิน 4,000 บาท/คืนแล้ว — ส่วนต่างต้องจ่ายเอง",
    },
    {
        "key": "opd", "icon": "💊", "name": "ผู้ป่วยนอก (OPD)", "sub": "เข้าพบแพทย์ทั่วไป",
        "current": 0, "target": 30000, "status": "gap", "from_": [],
        "note": "ไม่มีเลย เสี่ยงเวลาไปหาหมอทั่วไปที่ไม่ต้องนอนโรงพยาบาล เบี้ยไม่แพงถ้าซื้อเสริม (PA คุ้มครองเฉพาะอุบัติเหตุ)",
    },
]

BADGE_LABEL = {"duplicate": "ซ้ำซ้อน", "gap": "ยังขาด", "low": "ยังไม่พอ", "ok": "ครบแล้ว"}
DECISION_TYPE_LABEL = {"claim": "ยื่นเคลม", "buy_more": "ซื้อเพิ่ม", "no_action": "ยังไม่ทำ"}
OUTCOME_OPTIONS = [
    {"key": "approved", "label": "เคลมผ่านเต็มจำนวน"},
    {"key": "partially", "label": "ผ่านบางส่วน"},
    {"key": "rejected", "label": "ถูกปฏิเสธ"},
    {"key": "purchased", "label": "ซื้อแล้ว"},
]

QUICK_QUESTIONS = [
    "มีมอเตอร์ไซค์เก่า ค่ารักษา 8,000 บาท เบิกจากไหนได้บ้าง?",
    "รายได้สุทธิ 800,000 มีประกันชีวิต 40,000 หักลดหย่อนภาษีอีกได้เท่าไหร่?",
    "อายุ 35 อยากเกษียณตอน 60 มีเงินออม 500,000 ออมเดือนละ 60,000 พอไหม?",
    "อยากเก็บค่าเรียนลูก 2 ล้านใน 12 ปี ควรออมเดือนละเท่าไหร่?",
]

DISCLAIMER = (
    "⚠️ คำตอบนี้เป็นการประเมินจากข้อมูลกรมธรรม์ที่วิเคราะห์เท่านั้น "
    "ไม่ใช่การยืนยันสิทธิ์อย่างเป็นทางการจากบริษัทประกัน"
)


def coverage_with_rings():
    """Return COVERAGE with the ring percentage/colour computed server-side."""
    r = (92 - 9) / 2
    circ = 2 * math.pi * r
    out = []
    for c in COVERAGE:
        pct = round(min(c["current"] / c["target"], 1) * 100) if c["target"] else 0
        color = "#D9E2DF" if pct == 0 else ("#0F6E56" if pct >= 80 else "#EF9F27")
        out.append({
            **c,
            "pct": pct,
            "dasharray": f"{(pct / 100) * circ:.2f} {circ:.2f}",
            "ring_color": color,
            "badge_label": BADGE_LABEL[c["status"]],
        })
    return out


def total_premium():
    return sum(p["premium"] for p in POLICIES)


def mock_answer(question, decisions):
    learned = (
        "\n\n(↻ คำแนะนำนี้ได้รับการปรับตามผลลัพธ์จริงที่คุณบันทึกไว้แล้ว)"
        if any(d["outcome"] != "pending" for d in decisions)
        else ""
    )

    def has(*keywords):
        return any(k in question for k in keywords)

    if has("มอเตอร์ไซค์", "อุบัติเหตุ", "ล้ม", "รถ"):
        body = (
            "กรณีค่ารักษาจากอุบัติเหตุ เบิกได้จาก 2 กรมธรรม์ที่คุ้มครองหมวดนี้:\n"
            "1. เริ่มจาก เมืองไทย PA Plus (วงเงิน 30,000 บ./ครั้ง) เต็มวงเงินหลักก่อน\n"
            "2. หากค่ารักษาเกินวงเงิน เบิกจาก ประกันบัตรเครดิต KTC (20,000 บ./ครั้ง) เป็นวงเงินสำรอง\n"
            "ค่ารักษา 8,000 บาทอยู่ในวงเงินกรมธรรม์แรกสบาย ๆ เบิกที่เดียวจบ ไม่ต้องยื่นทั้งคู่ "
            "(การเบิกซ้อนกันตามค่าใช้จ่ายจริง ไม่ใช่เบิกสองเท่า)"
        )
    elif has("เบิกได้เท่าไร", "ค่ารักษาพยาบาล", "IPD", "ค่าห้อง", "เข้าเฝือก", "เย็บแผล"):
        body = (
            "กรณีค่ารักษาโรงพยาบาล (ผู้ป่วยใน) วงเงินที่คุณมีตอนนี้อยู่ที่กรมธรรม์เดียวคือ AIA Health Happy:\n"
            "• ค่าห้อง 4,000 บ./คืน (สูงสุด 90 คืน)\n"
            "• ค่ารักษา IPD 60,000 บ./ครั้ง และค่าชดเชยสูงสุด 150,000 บ./ครั้ง\n"
            "ข้อควรระวัง: หากเลือกห้องที่แพงกว่า 4,000 บ./คืน ส่วนต่างต้องจ่ายเอง "
            "และการเจ็บป่วย (ที่ไม่ใช่อุบัติเหตุ) เบิกจาก PA ทั้งสองฉบับไม่ได้เลย"
        )
    elif has("ลดหย่อน", "ภาษี", "สรรพากร"):
        body = (
            "🧮 เรียกเครื่องมือ Tax_Calculator (คำนวณจริง ไม่ใช่ AI เดา):\n"
            "จากรายได้สุทธิ 800,000 บ. ภาษีโดยประมาณก่อนหักลด ~75,000 บ.\n"
            "สิทธิ์ลดหย่อนประกันที่ยังเหลือ:\n"
            "• ประกันชีวิต เหลือ 60,000 บ. (ใช้ไป 40,000 จากเพดาน 100,000)\n"
            "• ประกันสุขภาพ เหลือ 25,000 บ.\n"
            "• ประกันบำนาญ เหลือ 200,000 บ.\n"
            "หากใช้สิทธิ์เพิ่มเต็ม ประหยัดภาษีได้อีกประมาณ 45,250 บ./ปี\n"
            "ข้อสังเกต: ประกันบำนาญให้วงเงินลดหย่อนสูงสุดและช่วยวางแผนเกษียณไปพร้อมกัน"
        )
    elif has("เกษียณ", "ออม") and not has("ค่าเรียน", "ค่าเล่าเรียน", "ลูก"):
        body = (
            "🧮 เรียกเครื่องมือ Retirement_Projector (ผลตอบแทนสมมติ 3%/ปี):\n"
            "อายุ 35 → เกษียณ 60 (ออม 25 ปี) มีทุน 500,000 + ออมเดือนละ 60,000\n"
            "• เงินก้อนโดยประมาณตอนเกษียณ ~3,234,000 บ.\n"
            "• กระแสเงินสดต่อปี (ถอน 4%/ปี) ~129,000 บ.\n"
            "หากเป้าหมายคือ 300,000 บ./ปี → ยังขาดต่อปีประมาณ 170,000 บ.\n"
            "ข้อสังเกต: เพิ่มเงินออมสม่ำเสมอ หรือพิจารณาระบบบำนาญที่ลดหย่อนภาษีได้ด้วย จะปิด gap ได้เร็วขึ้น"
        )
    elif has("ค่าเรียน", "ค่าเล่าเรียน", "ลูก", "การศึกษา"):
        body = (
            "🧮 เรียกเครื่องมือ Education_Planner:\n"
            "เป้าหมาย 2,000,000 บ. ใน 12 ปี (ผลตอบแทนสมมติ 3%/ปี)\n"
            "• ต้องออมประมาณ 10,900 บ./เดือน (131,000 บ./ปี)\n"
            "• ระยะยาว 12 ปี อาจพิจารณากองทุน Unit-Linked เพื่อโอกาสผลตอบแทนสูงขึ้น (มีความเสี่ยง)\n"
            "หากรับความเสี่ยงได้น้อย ควรสะสมระยะยาวจะมั่นคงกว่าแต่ต้องออมมากขึ้น"
        )
    elif has("ซื้อ", "เพิ่ม", "แนะนำ", "สะสมทรัพย์"):
        body = (
            "จากช่องโหว่ในกรมธรรม์ 2 จุดที่ควรอุดก่อน เรียงตามความเร่งด่วน:\n"
            "1. โรคร้ายแรง (CI) — ตอนนี้ 0% ไม่มีเลย ควรพิจารณาให้หนึ่งก้อนคุ้มครองที่เพียงพอเมื่อตรวจพบ\n"
            "2. OPD ผู้ป่วยนอก — ค่าใช้จ่ายหาหมอทั่วไป (เบี้ยไม่แพง 4-5 พันบาท/ปี) ถ้ามี OPD rider จะคุ้ม\n"
            "ส่วนหมวดอุบัติเหตุและชีวิต 'ซ้ำซ้อน' อยู่แล้ว ไม่ต้องซื้อเพิ่ม\n"
            "ข้อสังเกต: เบี้ยหลายฉบับซ้อนกัน ไม่ทำให้ได้ความคุ้มครองที่มากขึ้นจริง"
        )
    else:
        body = (
            "จากกรมธรรม์ 3 ฉบับของคุณ ภาพรวมคือ: ผู้ป่วยใน (IPD) ครอบคลุมดี, "
            "อุบัติเหตุและชีวิตมีความซ้ำซ้อน 2 จุด, ส่วนที่ยังขาดคือโรคร้ายแรงและ OPD "
            "อยากให้เจาะลึกหมวดไหน ลองถามเฉพาะเจาะจง เช่น 'เบิกค่ารักษาจากที่ไหนได้บ้าง?'"
        )

    return body + learned + "\n\n" + DISCLAIMER


def build_system_prompt(decisions):
    """Same context the browser used to build in Stage 1-3's ChatScreen —
    now assembled server-side, right next to the data it describes."""
    past = [
        {
            "การตัดสินใจ": d["decision_type"],
            "บริบท": d["context"],
            "ผลลัพธ์": d["outcome"],
            "รายละเอียด": d["outcome_detail"],
        }
        for d in decisions
    ]
    return f"""คุณคือผู้ช่วยที่เชี่ยวชาญด้านประกันและวางแผนการเงินส่วนบุคคล ตอบภาษาไทย กระชับ ไม่เกิน 6-8 ประโยค
ตอบจากข้อมูลกรมธรรม์ของผู้ใช้เท่านั้น ห้ามเดาเรื่องที่ไม่มีข้อมูล
เมื่อผู้ใช้ถามเรื่องซื้อเพิ่ม ให้ระบุ: กรมธรรม์ที่เกี่ยวข้อง, วงเงินโดยประมาณ, ลำดับการเคลมต้น-หลัง
ปิดท้ายทุกคำตอบด้วย: "{DISCLAIMER}"

## กรมธรรม์ของผู้ใช้
{json.dumps(POLICIES, ensure_ascii=False, indent=1)}

## ผลควบคุมความคุ้มครอง
{json.dumps([{"หมวด": c["name"], "สถานะ": c["status"], "มีอยู่": c["current"], "เป้าหมาย": c["target"], "หมายเหตุ": c["note"]} for c in COVERAGE], ensure_ascii=False, indent=1)}

## ประวัติการตัดสินใจและผลลัพธ์จริง (feedback loop)
{json.dumps(past, ensure_ascii=False, indent=1) if past else "ยังไม่มี"}"""


def call_claude(question, history, decisions):
    """Try the real Claude API; fall back to mock_answer() if no key is
    configured or the call fails for any reason — identical fallback shape
    to the try/fetch/catch in the original React prototype."""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        return mock_answer(question, decisions), False

    try:
        import anthropic

        client = anthropic.Anthropic(api_key=api_key)
        response = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=1000,
            system=build_system_prompt(decisions),
            messages=[{"role": m["role"], "content": m["content"]} for m in history] + [
                {"role": "user", "content": question}
            ],
        )
        text = "".join(block.text for block in response.content if block.type == "text")
        if not text:
            raise ValueError("empty response")
        return text, True
    except Exception:
        return mock_answer(question, decisions), False
