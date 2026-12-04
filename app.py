"""SpendSense Flask app: serves the frontend and exposes the AI endpoints."""
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

load_dotenv()

import ai_service  # noqa: E402  (imported after load_dotenv so env vars are available)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024  # reject oversized request bodies


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/health")
def health():
    """Lets the frontend know whether AI features are configured."""
    return jsonify(
        {
            "status": "ok",
            "ai_configured": ai_service.is_configured(),
        }
    )


def _run_ai(handler):
    """Runs an AI handler against the JSON body and converts errors to JSON responses."""
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Request body must be valid JSON."}), 400
    try:
        return jsonify(handler(payload))
    except ai_service.AIError as exc:
        return jsonify({"error": exc.message}), exc.status
    except Exception:  # never leak internals or secrets to the browser
        app.logger.exception("Unexpected error in AI endpoint")
        return jsonify({"error": "Something went wrong on the server. Please try again."}), 500


@app.post("/api/categorize")
def categorize():
    return _run_ai(ai_service.categorize_transaction)


@app.post("/api/insights")
def insights():
    return _run_ai(ai_service.generate_insights)


@app.errorhandler(413)
def too_large(_error):
    return jsonify({"error": "Request is too large."}), 413


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
    )
