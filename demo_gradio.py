"""Gradio Public Tunnel & Remote Demo for Cơm Niêu An Nam.

Mounts the full Flask backend + built React SPA + real `restaurant.db` directly
inside Gradio (`share=True`) so both the embedded dashboard tabs and direct
customer/admin/API routes work cleanly over the public `https://*.gradio.live` tunnel.

Usage:
    python demo_gradio.py
"""

import os
import sys
import threading

# Auto-detect and switch to .venv interpreter if running with global python
_base_dir = os.path.dirname(os.path.abspath(__file__))
_venv_py = os.path.join(_base_dir, ".venv", "Scripts", "python.exe")
if os.path.isfile(_venv_py) and os.path.normcase(sys.executable) != os.path.normcase(_venv_py):
    import subprocess
    sys.exit(subprocess.call([_venv_py] + sys.argv))

_venv_site = os.path.join(_base_dir, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

if _base_dir not in sys.path:
    sys.path.insert(0, _base_dir)

import gradio as gr
from a2wsgi import WSGIMiddleware

from backend.core.app import create_app
from backend.core.config.server_config import SERVER_CONFIG

flask_app = create_app()
flask_asgi = WSGIMiddleware(flask_app)

FLASK_PREFIXES = (
    "/api/",
    "/api",
    "/images/",
    "/admin/",
    "/admin",
    "/staff/",
    "/staff",
    "/booking/",
    "/booking",
    "/dat-ban/",
    "/dat-ban",
    "/menu",
    "/thuc-don",
    "/lookup",
    "/tra-cuu",
    "/about",
    "/gioi-thieu",
    "/reviews",
    "/danh-gia",
    "/contact",
    "/lien-he",
    "/classic-booking",
    "/xac-nhan",
    "/thanh-toan",
    "/ket-qua",
)
FLASK_EXACT_FILES = {"/favicon.png", "/robots.txt", "/QR.jpg"}


def _is_flask_asset(path: str) -> bool:
    """Return True only when `/assets/...` or `/static/...` points to a real Flask/SPA file."""
    if path.startswith("/assets/"):
        rel = path[len("/assets/"):].lstrip("/")
        candidates = (
            os.path.join(SERVER_CONFIG["FRONTEND_DIST"], "assets", rel),
            os.path.join(SERVER_CONFIG["STATIC_ASSETS"], rel),
            os.path.join(SERVER_CONFIG["SYSTEM_ASSETS"], rel),
        )
        return any(os.path.isfile(p) for p in candidates)
    if path.startswith("/static/"):
        rel = path[len("/static/"):].lstrip("/")
        return os.path.isfile(os.path.join(SERVER_CONFIG["SYSTEM_ASSETS"], rel))
    return False


class FlaskAndGradioRouterMiddleware:
    """ASGI dispatcher routing Flask SPA/API/assets cleanly without breaking Gradio internals."""

    def __init__(self, asgi_app):
        self.asgi_app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http":
            path = scope.get("path", "") or "/"

            # Embedded iframe routes under `/app/...` -> strip `/app` prefix before Flask
            if path == "/app" or path.startswith("/app/"):
                stripped = path[len("/app"):] or "/"
                forwarded_scope = dict(scope)
                forwarded_scope["path"] = stripped
                forwarded_scope["raw_path"] = stripped.encode("utf-8")
                await flask_asgi(forwarded_scope, receive, send)
                return

            # API, React SPA routes, static files, and built Vite assets -> pass verbatim to Flask
            if (
                path in FLASK_EXACT_FILES
                or _is_flask_asset(path)
                or any(path == p or path.startswith(p if p.endswith("/") else f"{p}/") for p in FLASK_PREFIXES)
            ):
                await flask_asgi(scope, receive, send)
                return

        await self.asgi_app(scope, receive, send)


def run_local_flask():
    """Run direct local Flask listener on port 5000 alongside Gradio."""
    try:
        flask_app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)
    except Exception as exc:
        print(f"[Flask Local Runner] {exc}")


custom_css = """
body, .gradio-container {
    background-color: #F8F6F3 !important;
    font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif !important;
}
.brand-header {
    background: linear-gradient(135deg, #3B1A14 0%, #2A120E 100%);
    color: #FFFFFF;
    padding: 24px;
    border-radius: 20px;
    border-bottom: 4px solid #9E3B28;
    margin-bottom: 20px;
}
.badge-clay {
    background-color: #9E3B28;
    color: #FFFFFF;
    font-size: 11px;
    font-weight: 800;
    padding: 4px 10px;
    border-radius: 9999px;
    display: inline-block;
    letter-spacing: 0.05em;
    text-transform: uppercase;
}
.app-card {
    background: #FFFFFF;
    border: 1px solid #EBE5DF;
    border-radius: 16px;
    padding: 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}
"""

with gr.Blocks(title="Cơm Niêu An Nam | Remote Demo") as demo:
    with gr.Row():
        gr.HTML("""
        <div class="brand-header">
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
                <div style="display: flex; align-items: center; gap: 16px;">
                    <img src="/app/assets/image/logo.jpg" alt="Logo Cơm Niêu An Nam" style="width: 54px; height: 54px; border-radius: 14px; object-fit: cover; border: 2px solid #9E3B28; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
                    <div>
                        <div class="badge-clay">Hệ Thống Đặt Bàn Thông Minh V2.0</div>
                        <h1 style="font-size: 26px; font-weight: 900; margin: 4px 0 0 0; letter-spacing: 0.5px;">CƠM NIÊU AN NAM (ĐÀ NẴNG)</h1>
                        <p style="font-size: 13px; color: #F5D3C8; margin: 4px 0 0 0;">
                            Dữ liệu thật • 67 Món Chuẩn • SePay ACB Tự Động • Nhắc hẹn Gmail 2h &amp; 15p
                        </p>
                    </div>
                </div>
                <div style="text-align: right;">
                    <span style="background: rgba(34, 139, 69, 0.2); color: #4ADE80; font-size: 12px; font-weight: 700; padding: 6px 14px; border-radius: 12px; border: 1px solid rgba(74, 222, 128, 0.3);">
                        ● Gradio Public Tunnel Ready
                    </span>
                </div>
            </div>
        </div>
        """)

    with gr.Row():
        with gr.Column(scale=1):
            gr.HTML("""
            <div class="app-card" style="margin-bottom: 16px;">
                <h3 style="font-size: 14px; font-weight: 800; color: #3B1A14; margin-top: 0; text-transform: uppercase;">
                    🔑 Tài Khoản Phân Quyền (RBAC)
                </h3>
                <div style="font-size: 12px; line-height: 1.8; color: #2A2421;">
                    <div style="padding: 8px; background: #FDF6E7; border: 1px solid #C87A14; border-radius: 10px; margin-bottom: 8px;">
                        <strong style="color: #C87A14;">👑 Quản Trị (Admin):</strong><br>
                        <code>admin</code> / <code>Admin@123</code><br>
                        <em>Toàn quyền nhân sự, thực đơn, đặt bàn, thống kê &amp; audit</em>
                    </div>
                    <div style="padding: 8px; background: #EAF5EC; border: 1px solid #228B45; border-radius: 10px;">
                        <strong style="color: #228B45;">👔 Nhân Viên (Staff):</strong><br>
                        <code>staff</code> / <code>Staff@123</code><br>
                        <em>Check-in, hoàn tất bàn, xác nhận cọc, màn hình bếp</em>
                    </div>
                </div>
            </div>

            <div class="app-card">
                <h3 style="font-size: 14px; font-weight: 800; color: #3B1A14; margin-top: 0; text-transform: uppercase;">
                    🧭 Lối Tắt Hệ Thống (Direct Links)
                </h3>
                <div style="display: flex; flex-direction: column; gap: 8px; font-size: 12px;">
                    <a href="/app/" target="_blank" style="padding: 8px 12px; background: #9E3B28; color: white; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Trang Chủ Khách Hàng (React SPA)
                    </a>
                    <a href="/app/admin/bookings" target="_blank" style="padding: 8px 12px; background: #3B1A14; color: white; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Quản Lý 1.000 Booking
                    </a>
                    <a href="/app/admin/floor-map" target="_blank" style="padding: 8px 12px; background: #F8F6F3; color: #3B1A14; border: 1px solid #EBE5DF; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Sơ Đồ Bàn Live 2D (POS)
                    </a>
                    <a href="/app/admin/preorders" target="_blank" style="padding: 8px 12px; background: #F8F6F3; color: #3B1A14; border: 1px solid #EBE5DF; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Màn Hình Bếp (Pre-orders)
                    </a>
                    <a href="/app/admin/menu" target="_blank" style="padding: 8px 12px; background: #F8F6F3; color: #3B1A14; border: 1px solid #EBE5DF; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Quản Lý Thực Đơn
                    </a>
                    <a href="/app/admin/analytics" target="_blank" style="padding: 8px 12px; background: #F8F6F3; color: #3B1A14; border: 1px solid #EBE5DF; border-radius: 8px; font-weight: 700; text-decoration: none; text-align: center;">
                        Thống Kê &amp; Báo Cáo
                    </a>
                </div>
            </div>
            """)

        with gr.Column(scale=3):
            with gr.Tabs():
                with gr.Tab("🍽️ Cổng Khách Hàng (Customer Booking)"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #3B1A14; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Giao Diện Đặt Bàn Khách Hàng (Chọn Bàn • Đặt Món • Cọc VietQR • Tra Cứu)</span>
                            <a href="/app/" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

                with gr.Tab("📋 Quản Lý Booking (1.000 Đơn)"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #3B1A14; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Bảng Đặt Bàn Phân Trang Gọn &amp; Tô Màu Theo Trạng Thái</span>
                            <a href="/app/admin/bookings" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/admin/bookings" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

                with gr.Tab("👔 Sơ Đồ Bàn POS (Live Floor Map)"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #2A120E; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Sơ Đồ Bàn 2D Live (Nhận Khách • Check-in • Đổi Trạng Thái)</span>
                            <a href="/app/admin/floor-map" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/admin/floor-map" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

                with gr.Tab("👨‍🍳 Màn Hình Bếp (Pre-orders)"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #1E293B; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Màn Hình Bếp (Danh Sách Món Đặt Trước Theo Bàn &amp; Khung Giờ)</span>
                            <a href="/app/admin/preorders" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/admin/preorders" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

                with gr.Tab("📊 Thống Kê & Doanh Thu"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #3B1A14; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Thống Kê Doanh Thu Cọc • Tỷ Lệ Chuyển Đổi • Top Món Ăn</span>
                            <a href="/app/admin/analytics" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/admin/analytics" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

                with gr.Tab("🔑 Đăng Nhập Quản Trị / Staff"):
                    gr.HTML("""
                    <div style="background: white; border: 1px solid #EBE5DF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
                        <div style="background: #2A120E; color: white; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700;">
                            <span>Cổng Đăng Nhập RBAC (Admin &amp; Staff)</span>
                            <a href="/app/admin/login" target="_blank" style="color: #F5D3C8; font-size: 12px; text-decoration: underline;">Mở tab riêng ↗</a>
                        </div>
                        <iframe src="/app/admin/login" style="width: 100%; height: 860px; border: none; display: block;"></iframe>
                    </div>
                    """)

demo.app.add_middleware(FlaskAndGradioRouterMiddleware)


if __name__ == "__main__":
    flask_thread = threading.Thread(target=run_local_flask, daemon=True)
    flask_thread.start()

    port = int(os.environ.get("GRADIO_PORT", "7860"))
    share_flag = os.environ.get("GRADIO_SHARE", "true").lower() in ("true", "1", "yes")

    print("=" * 65)
    print("  CƠM NIÊU AN NAM - GRADIO LIVE TUNNEL STARTING")
    print("=" * 65)
    print("  Local direct Flask URL:  http://127.0.0.1:5000")
    print(f"  Local Gradio portal:     http://127.0.0.1:{port}")
    print(f"  Public tunnel share:     {share_flag}")
    print("=" * 65)

    demo.launch(
        server_name="0.0.0.0",
        server_port=port,
        share=share_flag,
        show_error=True,
        theme=gr.themes.Soft(),
        css=custom_css,
    )
