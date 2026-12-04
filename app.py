"""SpendSense Flask app: serves the frontend and exposes the AI endpoints."""
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template

load_dotenv()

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
            "ai_configured": bool(os.getenv("ANTHROPIC_API_KEY", "").strip()),
        }
    )


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
    )
