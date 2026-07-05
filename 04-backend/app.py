"""PolicySense — stage 4: Python backend.

A classic server-rendered Flask app: every action is a full <form> POST,
the server holds all state in the session, and Jinja renders the finished
HTML. There is no JSON, no fetch(), no AJAX yet — that decoupling is
Stage 5's job (the "API" layer).

Run:
    pip install -r requirements.txt
    python app.py
Then open http://127.0.0.1:5000
"""

import os
from functools import wraps

from flask import Flask, redirect, render_template, request, session, url_for

import data

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "dev-only-secret-do-not-use-in-production")


def require_login(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("logged_in"):
            return redirect(url_for("login"))
        return view(*args, **kwargs)
    return wrapped


def require_analyzed(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("analyzed"):
            return redirect(url_for("upload"))
        return view(*args, **kwargs)
    return wrapped


def pending_count():
    return sum(1 for d in session.get("decisions", []) if d["outcome"] == "pending")


@app.context_processor
def inject_nav():
    return {"show_nav": session.get("logged_in", False), "pending_count": pending_count()}


@app.route("/")
def index():
    return redirect(url_for("login") if not session.get("logged_in") else url_for("upload"))


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        session["logged_in"] = True
        session.setdefault("decisions", [])
        session.setdefault("messages", [])
        return redirect(url_for("upload"))
    return render_template("login.html", show_nav=False)


@app.route("/upload")
@require_login
def upload():
    return render_template("upload.html")


@app.route("/upload/analyze", methods=["POST"])
@require_login
def analyze():
    session["analyzed"] = True
    return redirect(url_for("dashboard"))


@app.route("/dashboard")
@require_login
@require_analyzed
def dashboard():
    coverage = data.coverage_with_rings()
    dup_count = sum(1 for c in coverage if c["status"] == "duplicate")
    gap_count = sum(1 for c in coverage if c["status"] == "gap")
    return render_template(
        "dashboard.html",
        policies=data.POLICIES,
        coverage=coverage,
        total_premium=data.total_premium(),
        dup_count=dup_count,
        gap_count=gap_count,
        decisions=session.get("decisions", []),
        decision_type_label=data.DECISION_TYPE_LABEL,
        outcome_options=data.OUTCOME_OPTIONS,
        outcome_label={o["key"]: o["label"] for o in data.OUTCOME_OPTIONS},
    )


@app.route("/dashboard/decide", methods=["POST"])
@require_login
def decide():
    decisions = session.get("decisions", [])
    decisions.append({
        "id": len(decisions) + 1,
        "decision_type": request.form["decision_type"],
        "context": request.form["context"],
        "outcome": "pending",
        "outcome_detail": None,
    })
    session["decisions"] = decisions
    return redirect(url_for("chat" if request.args.get("next") == "chat" else "dashboard"))


@app.route("/dashboard/outcome/<int:decision_id>", methods=["POST"])
@require_login
def record_outcome(decision_id):
    decisions = session.get("decisions", [])
    for d in decisions:
        if d["id"] == decision_id:
            d["outcome"] = request.form["outcome"]
    session["decisions"] = decisions
    return redirect(url_for("dashboard"))


@app.route("/chat")
@require_login
@require_analyzed
def chat():
    return render_template("chat.html", messages=session.get("messages", []), quick_questions=data.QUICK_QUESTIONS)


@app.route("/chat/send", methods=["POST"])
@require_login
def send_message():
    question = request.form["question"].strip()
    if question:
        messages = session.get("messages", [])
        messages.append({"role": "user", "content": question})
        messages.append({"role": "assistant", "content": data.mock_answer(question, session.get("decisions", []))})
        session["messages"] = messages
    return redirect(url_for("chat"))


if __name__ == "__main__":
    app.run(debug=True)
