import os

from flask import Flask, jsonify, render_template, request
from backend.auth import check_auth

import config
from backend.routes import api

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = (
    config.MAX_UPLOAD_MB + 10
) * 1024 * 1024

config.DOWNLOAD_DIR.mkdir(exist_ok=True)

from backend.accounts import api as accounts_api, init, interrupt_activity
init()
interrupt_activity()
app.register_blueprint(accounts_api)
from backend.firebase_auth import api as firebase_api
app.register_blueprint(firebase_api)
from backend.accounts import db
from backend import insights
from backend.insights_api import api as insights_api
with db() as connection:
    insights.init(connection)
app.register_blueprint(insights_api)
app.register_blueprint(api)



# Allowed frontend addresses
ALLOWED_ORIGINS = {
    "http://localhost:5500",
    "http://127.0.0.1:5500",
}

# Additional frontend address for future deployment
frontend_origin = os.environ.get("FRONTEND_ORIGIN")

if frontend_origin:
    ALLOWED_ORIGINS.add(frontend_origin.rstrip("/"))


@app.before_request
def limit_body():
    if (
        request.path != "/api/upscale"
        and (request.content_length or 0) > 16 * 1024
    ):
        return jsonify(error="Request too large."), 413


app.before_request(check_auth)

@app.errorhandler(413)
def too_large(e):
    return jsonify(
        error=f"File too large. The limit is {config.MAX_UPLOAD_MB} MB."
    ), 413


@app.after_request
def security_headers(resp):
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"

    # Allow requests from approved frontend addresses
    origin = request.headers.get("Origin")

    if request.path.startswith("/api/"):
        resp.vary.add("Origin")
        resp.headers["Cache-Control"] = "no-store"

        if origin in ALLOWED_ORIGINS:
            resp.headers["Access-Control-Allow-Origin"] = origin
            resp.headers["Access-Control-Allow-Methods"] = (
                "GET, POST, OPTIONS"
            )
            resp.headers["Access-Control-Allow-Headers"] = (
            "Content-Type, Authorization"
            )

    return resp


# Backend health check
@app.route("/api/health", methods=["GET"])
def health():
    response = jsonify(
        status="online",
        service="Cutavero"
    )

    response.headers["Cache-Control"] = "no-store"

    return response

@app.route("/api/auth/verify", methods=["GET"])
def verify_auth():
    response = jsonify(authenticated=True)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.route("/")
def home():
    return render_template("index.html")


for _page in ("about", "privacy", "terms"):
    app.add_url_rule(
        f"/{_page}",
        _page,
        (lambda p: lambda: render_template(f"{p}.html"))(_page)
    )


@app.errorhandler(404)
def not_found(e):
    if request.path.startswith("/api/"):
        return jsonify(error="Not found."), 404

    return render_template("about.html"), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify(error="Server error."), 500


if __name__ == "__main__":
    app.run(
        debug=os.environ.get("FLASK_DEBUG") == "1"
    )
