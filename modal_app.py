"""Modal.com Cloud Deployment Script for Cơm Niêu An Nam Reservation System.

Deploys the full-stack Flask + React SPA + APScheduler application onto Modal.com
with persistent SQLite storage on `modal.Volume` (`restaurant-data-vol`) and
environment configuration via `modal.Secret` (`restaurant-env`).

Usage:
    modal serve modal_app.py       # Ephemeral preview URL with live reload
    modal deploy modal_app.py      # Production persistent URL
"""

import os
import sys

import modal

APP_ROOT = os.path.dirname(os.path.abspath(__file__))

# Define cloud container image with all requirements, backend (+ raw_data), and built frontend
app_image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install_from_requirements(os.path.join(APP_ROOT, "requirements.txt"))
    .add_local_dir(os.path.join(APP_ROOT, "backend"), remote_path="/root/backend")
    .add_local_dir(os.path.join(APP_ROOT, "frontend", "dist"), remote_path="/root/frontend/dist")
)

# Persistent cloud volume for SQLite database (`restaurant.db`)
data_volume = modal.Volume.from_name("restaurant-data-vol", create_if_missing=True)

# Modal Secret containing Gmail SMTP, PAYMENT_WEBHOOK_SECRET, VietQR & Flask SECRET_KEY
env_secret = modal.Secret.from_name("restaurant-env")

app = modal.App(name="com-nieu-an-nam", image=app_image)


def _configure_modal_env() -> str:
    """Ensure `/root` is on sys.path and SQLite points to the persistent Modal Volume."""
    if "/root" not in sys.path:
        sys.path.insert(0, "/root")

    os.makedirs("/data", exist_ok=True)
    db_file = "/data/restaurant.db"
    os.environ["DATABASE_PATH"] = db_file
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file}"
    return db_file


@app.function(
    image=app_image,
    volumes={"/data": data_volume},
    secrets=[env_secret],
    scaledown_window=300,
    max_containers=1,
)
@modal.concurrent(max_inputs=50)
@modal.wsgi_app()
def flask_app():
    """Return the WSGI Flask application backed by persistent `/data/restaurant.db`."""
    db_file = _configure_modal_env()

    from flask import request
    from sqlalchemy import text
    from backend.core.app import create_app
    from backend.database.connection import db

    wsgi_app = create_app()

    # Checkpoint SQLite WAL and commit Modal Volume so startup migrations/seeds persist reliably
    try:
        with wsgi_app.app_context():
            db.session.execute(text("PRAGMA wal_checkpoint(TRUNCATE)"))
            db.session.commit()
        data_volume.commit()
    except Exception as exc:
        print(f"[Modal] Volume commit note: {exc}")

    @wsgi_app.after_request
    def _commit_volume_on_mutation(response):
        if request.method in ("POST", "PUT", "PATCH", "DELETE") and response.status_code < 500:
            try:
                data_volume.commit()
            except Exception as exc:
                print(f"[Modal] Volume commit note: {exc}")
        return response

    return wsgi_app


@app.function(
    image=app_image,
    schedule=modal.Period(minutes=3),
    scaledown_window=10,
    volumes={"/data": data_volume},
    secrets=[modal.Secret.from_name("restaurant-env")],
    max_containers=1,
)
def scheduled_reminder_and_hold_cleanup():
    """Run 2h/5m email reminders and expired hold cleanup even when WSGI web container scales to zero."""
    _configure_modal_env()
    os.environ["DISABLE_BACKGROUND_SCHEDULER"] = "1"

    from backend.core.app import create_app
    from backend.system.middleware.hold_middleware import release_expired_holds
    from backend.system.utils.reminder_scheduler import scan_and_send_booking_reminders

    app_instance = create_app()
    with app_instance.app_context():
        released = release_expired_holds()
        sent = scan_and_send_booking_reminders(app_instance)

    try:
        data_volume.commit()
    except Exception as exc:
        print(f"[Modal Cron] Volume commit note: {exc}")

    print(f"[Modal Cron] released_holds={released}, reminders_sent={sent}")
