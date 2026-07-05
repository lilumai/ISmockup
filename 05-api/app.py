"""PolicySense — stage 5: the API layer ("connect it").

Stage 4 rendered finished HTML per request. Stage 5 splits the app in two:
- this Flask process now only serves static files and a JSON REST API
  under /api/*
- the browser (static/script.js) owns rendering, calling the API with
  fetch() the same way it would call any third-party service

/api/chat additionally demonstrates the actual external connector: if
ANTHROPIC_API_KEY is set, it calls the real Claude API; otherwise it falls
back to the same offline mock_answer() logic used in every earlier stage.

Run:
    pip install -r requirements.txt
    python app.py
Then open http://127.0.0.1:5000
"""

import os

from flask import Flask, jsonify, request, send_from_directory, session

import data

app = Flask(__name__, static_folder="static", static_url_path="")
app.secret_key = os.environ.get("SECRET_KEY", "dev-only-secret-do-not-use-in-production")


def ensure_session():
    session.setdefault("decisions", [])
    session.setdefault("messages", [])
    session.setdefault("analyzed", False)


@app.route("/")
def root():
    return send_from_directory(app.static_folder, "login.html")


@app.get("/api/state")
def get_state():
    ensure_session()
    coverage = data.coverage_with_rings()
    return jsonify({
        "analyzed": session["analyzed"],
        "policies": data.POLICIES,
        "coverage": coverage,
        "total_premium": data.total_premium(),
        "dup_count": sum(1 for c in coverage if c["status"] == "duplicate"),
        "gap_count": sum(1 for c in coverage if c["status"] == "gap"),
        "decisions": session["decisions"],
        "messages": session["messages"],
        "quick_questions": data.QUICK_QUESTIONS,
        "decision_type_label": data.DECISION_TYPE_LABEL,
        "outcome_options": data.OUTCOME_OPTIONS,
    })


@app.post("/api/analyze")
def analyze():
    ensure_session()
    session["analyzed"] = True
    return jsonify({"analyzed": True})


@app.post("/api/decisions")
def create_decision():
    ensure_session()
    body = request.get_json(force=True)
    decisions = session["decisions"]
    decision = {
        "id": len(decisions) + 1,
        "decision_type": body["decision_type"],
        "context": body["context"],
        "outcome": "pending",
        "outcome_detail": None,
    }
    decisions.append(decision)
    session["decisions"] = decisions
    return jsonify(decision), 201


@app.patch("/api/decisions/<int:decision_id>")
def update_decision(decision_id):
    ensure_session()
    body = request.get_json(force=True)
    decisions = session["decisions"]
    updated = None
    for d in decisions:
        if d["id"] == decision_id:
            d["outcome"] = body["outcome"]
            updated = d
    session["decisions"] = decisions
    if updated is None:
        return jsonify({"error": "decision not found"}), 404
    return jsonify(updated)


@app.post("/api/chat")
def chat():
    ensure_session()
    body = request.get_json(force=True)
    question = (body.get("question") or "").strip()
    if not question:
        return jsonify({"error": "question is required"}), 400

    messages = session["messages"]
    history = list(messages)
    messages.append({"role": "user", "content": question})
    answer, used_claude = data.call_claude(question, history, session["decisions"])
    messages.append({"role": "assistant", "content": answer})
    session["messages"] = messages

    return jsonify({"role": "assistant", "content": answer, "used_claude": used_claude})


if __name__ == "__main__":
    app.run(debug=True)
