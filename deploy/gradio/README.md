# Triển khai Demo Public qua Gradio (`demo_gradio.py`)

Bản Gradio chạy song song Flask server (`http://127.0.0.1:5000`) và cổng Gradio (`http://127.0.0.1:7860`) kết nối trực tiếp với cơ sở dữ liệu thật `restaurant.db`, đồng thời mở đường hầm public (`share=True` → `https://xxxx.gradio.live`) để kiểm thử từ xa trên điện thoại hoặc gửi link xem trước.

## 1. Khởi chạy bản Gradio Public Tunnel
Bạn có thể dùng một trong hai lệnh sau ở thư mục gốc dự án:
```bash
python demo_gradio.py
```
Hoặc chạy thông qua master orchestrator:
```bash
python main.py --gradio
```

## 2. Chế độ chỉ chạy Local (không mở tunnel public)
```bash
# PowerShell
$env:GRADIO_SHARE="false"; python demo_gradio.py

# Linux / macOS / Git Bash
GRADIO_SHARE=false python demo_gradio.py
```

## 3. Cơ chế định tuyến đồng bộ
- Middleware `FlaskAndGradioRouterMiddleware` định tuyến các đường dẫn nhúng (`/app/*`), API (`/api/*`), trang SPA (`/admin/*`, `/staff/*`, `/booking`, `/menu`, `/lookup`, ...) và file tĩnh của React (`frontend/dist/assets/*`, `/images/*`) thẳng vào Flask WSGI mà không làm xung đột tài nguyên nội bộ của Gradio.
- Nhờ đó tất cả các tab iframe bên trong Gradio lẫn nút **"Mở tab riêng ↗"** trên link `https://xxxx.gradio.live` đều thao tác trực tiếp trên `restaurant.db` thật.

