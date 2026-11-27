"""Master Orchestrator for Cơm Niêu An Nam Reservation System.

Manages application execution, auto-seeding, and graceful shutdown.
Supports standard Flask server and Gradio remote demo tunnel.
"""

import os
import sys
import subprocess

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

_venv_site = os.path.join(ROOT_DIR, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

VENV_PYTHON = os.path.join(ROOT_DIR, ".venv", "Scripts", "python.exe") if os.name == "nt" else os.path.join(ROOT_DIR, ".venv", "bin", "python")


def main():
    python_exec = VENV_PYTHON if os.path.exists(VENV_PYTHON) else sys.executable
    env = os.environ.copy()
    env["PYTHONPATH"] = ROOT_DIR + (os.pathsep + env.get("PYTHONPATH", "") if env.get("PYTHONPATH") else "")

    is_gradio_mode = "--gradio" in sys.argv or "-g" in sys.argv

    print("==================================================================")
    print(" CƠM NIÊU AN NAM - RESTAURANT RESERVATION SYSTEM")
    print(" Hệ thống Đặt Bàn & Đặt Món Trước Chuẩn Thương Mại")
    print(" Cấu trúc Chuẩn Modular MVC & RBAC")
    print("==================================================================")
    print(f"[Orchestrator] Using Python interpreter: {python_exec}")
    print("[Orchestrator] Initializing database and seed data...")

    # Run seeder
    subprocess.run([python_exec, os.path.join("backend", "database", "seeds", "seeder.py")], cwd=ROOT_DIR, env=env)

    if is_gradio_mode:
        print("\n[Orchestrator] Launching Gradio Remote Demo Tunnel...")
        try:
            subprocess.run([python_exec, "demo_gradio.py"], cwd=ROOT_DIR, env=env)
        except KeyboardInterrupt:
            print("\n[Orchestrator] Đã dừng Gradio demo an toàn.")
        return

    # Standard Flask Server
    print("\n[Orchestrator] Starting Flask Application on http://127.0.0.1:5000 ...")
    print("👉 Khách hàng: http://127.0.0.1:5000/")
    print("👉 Đặt bàn 2D: http://127.0.0.1:5000/classic-booking")
    print("👉 Tra cứu đơn: http://127.0.0.1:5000/lookup")
    print("👉 Quản trị viên: http://127.0.0.1:5000/admin/login")
    print("👉 Nhân viên & Bếp: http://127.0.0.1:5000/staff/floor-map")
    print("💡 Mẹo: Chạy 'python main.py --gradio' hoặc 'python demo_gradio.py' để mở giao diện Gradio & tạo public link!")
    print("------------------------------------------------------------------")
    print("Nhấn Ctrl+C để dừng hệ thống.")

    try:
        subprocess.run([python_exec, os.path.join("backend", "core", "app.py")], cwd=ROOT_DIR, env=env)
    except KeyboardInterrupt:
        print("\n[Orchestrator] Đã dừng hệ thống an toàn.")


if __name__ == "__main__":
    main()
