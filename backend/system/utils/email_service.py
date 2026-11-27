"""Email Notification Service for Cơm Niêu An Nam."""

import html
import os
import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from flask import current_app, has_app_context

from backend.system.config.restaurant_config import RESTAURANT_INFO
from backend.system.utils.formatters import format_currency

logger = logging.getLogger(__name__)


class EmailService:
    def _load_smtp_config(self):
        return {
            'host': os.environ.get('SMTP_HOST', '').strip(),
            'port': int(os.environ.get('SMTP_PORT', '587')),
            'user': os.environ.get('SMTP_USER', '').strip(),
            'pass': os.environ.get('SMTP_PASS', '').strip(),
            'from_email': os.environ.get('SMTP_FROM', 'annamquandn@gmail.com').strip(),
            'from_name': os.environ.get('SMTP_FROM_NAME', 'Cơm Niêu An Nam').strip(),
        }

    @staticmethod
    def _is_smtp_configured(cfg: dict) -> bool:
        pwd = cfg.get('pass', '')
        return bool(
            cfg.get('host')
            and cfg.get('user')
            and pwd
            and pwd != 'your_app_password_here'
        )

    @staticmethod
    def _build_items_html(booking) -> str:
        if not booking.items:
            return """
            <tr>
                <td colspan="4" style="padding: 12px; text-align: center; color: #64748B; font-style: italic;">
                    Quý khách chưa đặt món trước. Quý khách có thể gọi món trực tiếp khi đến nhà hàng!
                </td>
            </tr>
            """
        rows = []
        for idx, item in enumerate(booking.items, start=1):
            dish_name = item.menu_item.name if item.menu_item else "Món ăn"
            rows.append(f"""
            <tr style="border-bottom: 1px solid #E2E8F0;">
                <td style="padding: 10px 8px; color: #334155;">{idx}. {dish_name}</td>
                <td style="padding: 10px 8px; text-align: center; color: #334155;">{item.quantity}</td>
                <td style="padding: 10px 8px; text-align: right; color: #334155;">{format_currency(item.unit_price)}</td>
                <td style="padding: 10px 8px; text-align: right; font-weight: 600; color: #0F2C59;">{format_currency(item.subtotal)}</td>
            </tr>
            """)
        return "".join(rows)

    def _dispatch_html_email(self, recipient: str, subject: str, html_body: str, booking_code: str, log_label: str) -> bool:
        if has_app_context() and current_app.config.get("TESTING") and not os.environ.get("ENABLE_TEST_SMTP"):
            logger.info(f"[EmailService TEST] Skipped external SMTP for {log_label} ({booking_code} -> {recipient})")
            return True
        cfg = self._load_smtp_config()
        if not self._is_smtp_configured(cfg):
            print("\n=======================================================")
            print(f"[EmailService MOCK] {log_label}")
            print(f"To: {recipient}")
            print(f"Subject: {subject}")
            print(f"Booking Code: {booking_code}")
            print("=======================================================\n")
            return True

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{cfg['from_name']} <{cfg['from_email']}>"
        msg["To"] = recipient
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        with smtplib.SMTP(cfg['host'], cfg['port'], timeout=15) as server:
            server.starttls()
            server.login(cfg['user'], cfg['pass'])
            server.sendmail(cfg['from_email'], [recipient], msg.as_string())

        logger.info(f"{log_label} dispatched successfully to {recipient} for booking {booking_code}")
        return True

    def send_booking_confirmation(self, booking) -> bool:
        """Send HTML confirmation email to the customer upon verified deposit."""
        try:
            recipient = (booking.customer_email or '').strip()
            if not recipient:
                logger.warning(f"Booking {booking.booking_code} has no customer email.")
                return False

            subject = f"[Cơm Niêu An Nam] Xác nhận đặt bàn thành công #{booking.booking_code}"
            items_html = self._build_items_html(booking)
            table_num = booking.table.table_number if booking.table else "N/A"
            area_name = booking.table.area if booking.table else "N/A"

            html_body = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <style>
                    body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #F8F6F3; margin: 0; padding: 20px; }}
                    .card {{ max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #EBE5DF; overflow: hidden; }}
                    .header {{ background-color: #3B1A14; color: #ffffff; padding: 24px; text-align: center; }}
                    .header h1 {{ margin: 0; font-size: 22px; color: #FAF7F2; }}
                    .badge {{ background: #9E3B28; color: #fff; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: bold; }}
                    .content {{ padding: 24px; }}
                    .info-box {{ background-color: #FAF7F2; border-left: 4px solid #9E3B28; padding: 16px; margin: 16px 0; border-radius: 4px; }}
                    .footer {{ background: #F8F6F3; padding: 16px; text-align: center; font-size: 13px; color: #64748B; border-top: 1px solid #E2E8F0; }}
                </style>
            </head>
            <body>
                <div class="card">
                    <div class="header">
                        <h1>{RESTAURANT_INFO['name'].upper()}</h1>
                        <p style="margin: 4px 0 0; color: #F5EBE6; font-size: 14px;">{RESTAURANT_INFO['brand_tagline']}</p>
                    </div>
                    <div class="content">
                        <div style="text-align: center; margin-bottom: 20px;">
                            <span class="badge">ĐÃ XÁC NHẬN ĐẶT BÀN THÀNH CÔNG</span>
                            <h2 style="color: #3B1A14; margin: 12px 0 4px;">Mã đặt bàn: #{booking.booking_code}</h2>
                        </div>
                        <p>Kính chào <strong>{booking.customer_name}</strong>,</p>
                        <p>Cơm Niêu An Nam xin chân thành cảm ơn Quý khách đã tin tưởng và đặt bàn trực tuyến. Chúng tôi đã nhận đủ số tiền cọc và hoàn tất việc giữ chỗ.</p>

                        <div class="info-box">
                            <h3 style="margin-top: 0; color: #3B1A14; font-size: 16px;">Chi tiết lịch hẹn</h3>
                            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                                <tr><td style="padding: 4px 0; color: #64748B;">Bàn phục vụ:</td><td style="font-weight: bold; color: #3B1A14;">{table_num} ({area_name})</td></tr>
                                <tr><td style="padding: 4px 0; color: #64748B;">Ngày dùng bữa:</td><td style="font-weight: bold; color: #3B1A14;">{booking.booking_date}</td></tr>
                                <tr><td style="padding: 4px 0; color: #64748B;">Khung giờ:</td><td style="font-weight: bold; color: #3B1A14;">{booking.time_slot}</td></tr>
                                <tr><td style="padding: 4px 0; color: #64748B;">Số lượng khách:</td><td style="font-weight: bold; color: #3B1A14;">{booking.party_size} khách</td></tr>
                                <tr><td style="padding: 4px 0; color: #64748B;">Tiền cọc đã thanh toán:</td><td style="font-weight: bold; color: #16A34A;">{format_currency(booking.deposit_amount)}</td></tr>
                            </table>
                        </div>

                        <h3 style="color: #3B1A14; font-size: 16px; margin-top: 24px;">Danh sách món ăn đặt trước</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                            <thead>
                                <tr style="background: #F1F5F9; text-align: left;">
                                    <th style="padding: 8px;">Tên món</th>
                                    <th style="padding: 8px; text-align: center;">SL</th>
                                    <th style="padding: 8px; text-align: right;">Đơn giá</th>
                                    <th style="padding: 8px; text-align: right;">Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>{items_html}</tbody>
                        </table>

                        <p style="margin-top: 24px; font-size: 13px; color: #475569;">
                            * <em>Quý khách vui lòng đến đúng giờ đã đăng ký. Khi đến nhà hàng, quý khách chỉ cần đọc Mã đặt bàn hoặc Số điện thoại để nhân viên hướng dẫn vào bàn ngay.</em>
                        </p>
                    </div>
                    <div class="footer">
                        <p style="margin: 0;"><strong>{RESTAURANT_INFO['name']} - Đà Nẵng</strong></p>
                        <p style="margin: 4px 0;">Địa chỉ: {RESTAURANT_INFO['address']}</p>
                        <p style="margin: 4px 0;">Hotline hỗ trợ: <strong>{RESTAURANT_INFO['hotline']}</strong> | Website: annamquan.info</p>
                    </div>
                </div>
            </body>
            </html>
            """
            return self._dispatch_html_email(
                recipient,
                subject,
                html_body,
                booking.booking_code,
                "Booking Confirmation Email",
            )
        except Exception as e:
            logger.error(f"Failed to send confirmation email to {booking.customer_email}: {e}")
            return False

    def _build_reminder_html(
        self,
        booking,
        subtitle: str,
        badge_text: str,
        intro_text: str,
        custom_note_html: str = "",
    ) -> str:
        """Build shared HTML body for automatic and manual reminder emails."""
        table_num = booking.table.table_number if booking.table else "N/A"
        area_name = booking.table.area if booking.table else "N/A"
        items_html = self._build_items_html(booking)
        return f"""
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <style>
                    body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #F8F6F3; margin: 0; padding: 20px; }}
                    .card {{ max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #EBE5DF; overflow: hidden; }}
                    .header {{ background-color: #3B1A14; color: #ffffff; padding: 24px; text-align: center; }}
                    .header h1 {{ margin: 0; font-size: 22px; color: #FAF7F2; }}
                    .badge {{ background: #C87A14; color: #fff; padding: 5px 14px; border-radius: 20px; font-size: 13px; font-weight: bold; }}
                    .content {{ padding: 24px; color: #2A2421; line-height: 1.6; }}
                    .info-box {{ background-color: #FAF7F2; border-left: 4px solid #C87A14; padding: 16px; margin: 16px 0; border-radius: 6px; }}
                    .note-box {{ background-color: #FDF2EE; border-left: 4px solid #9E3B28; padding: 14px 16px; margin: 16px 0; border-radius: 6px; }}
                    .footer {{ background: #F8F6F3; padding: 16px; text-align: center; font-size: 13px; color: #64748B; border-top: 1px solid #E2E8F0; }}
                </style>
            </head>
            <body>
                <div class="card">
                    <div class="header">
                        <h1>{RESTAURANT_INFO['name'].upper()}</h1>
                        <p style="margin: 4px 0 0; color: #F5EBE6; font-size: 14px;">{subtitle}</p>
                    </div>
                    <div class="content">
                        <div style="text-align: center; margin-bottom: 18px;">
                            <span class="badge">{badge_text}</span>
                            <h2 style="color: #3B1A14; margin: 12px 0 4px;">Mã đặt bàn: #{booking.booking_code}</h2>
                        </div>
                        <p>Kính chào <strong>{html.escape(str(booking.customer_name or ''))}</strong>,</p>
                        <p>{intro_text}</p>
                        {custom_note_html}

                        <div class="info-box">
                            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                                <tr><td style="padding: 5px 0; color: #64748B;">Mã đặt bàn:</td><td style="font-weight: bold; color: #9E3B28;">#{booking.booking_code}</td></tr>
                                <tr><td style="padding: 5px 0; color: #64748B;">Giờ nhận bàn:</td><td style="font-weight: bold; color: #3B1A14;">{booking.booking_date} • {booking.time_slot}</td></tr>
                                <tr><td style="padding: 5px 0; color: #64748B;">Vị trí bàn:</td><td style="font-weight: bold; color: #3B1A14;">Bàn {table_num} ({area_name})</td></tr>
                                <tr><td style="padding: 5px 0; color: #64748B;">Số lượng khách:</td><td style="font-weight: bold; color: #3B1A14;">{booking.party_size} khách</td></tr>
                                <tr><td style="padding: 5px 0; color: #64748B;">Địa chỉ nhà hàng:</td><td style="font-weight: bold; color: #3B1A14;">{RESTAURANT_INFO['address']}</td></tr>
                            </table>
                        </div>

                        <h3 style="color: #3B1A14; font-size: 15px; margin-top: 20px;">Món ăn đã đặt trước</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                            <thead>
                                <tr style="background: #F1F5F9; text-align: left;">
                                    <th style="padding: 8px;">Tên món</th>
                                    <th style="padding: 8px; text-align: center;">SL</th>
                                    <th style="padding: 8px; text-align: right;">Đơn giá</th>
                                    <th style="padding: 8px; text-align: right;">Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>{items_html}</tbody>
                        </table>

                        <p style="margin-top: 20px; font-size: 13.5px; color: #475569;">
                            Nếu Quý khách cần điều chỉnh giờ đến hoặc hỗ trợ chỉ đường, xin vui lòng liên hệ Hotline: <strong>{RESTAURANT_INFO['hotline']}</strong>.
                        </p>
                    </div>
                    <div class="footer">
                        <p style="margin: 0;"><strong>{RESTAURANT_INFO['name']}</strong></p>
                        <p style="margin: 4px 0;">Địa chỉ: {RESTAURANT_INFO['address']}</p>
                        <p style="margin: 4px 0;">Hotline: <strong>{RESTAURANT_INFO['hotline']}</strong> | Email: {RESTAURANT_INFO['email']}</p>
                    </div>
                </div>
            </body>
            </html>
        """

    def send_booking_reminder(self, booking, reminder_type: str = "2H") -> bool:
        """Send 2-hour or 5-minute advance reminder email to customer for confirmed reservation."""
        try:
            recipient = (booking.customer_email or '').strip()
            if not recipient:
                logger.warning(f"Booking {booking.booking_code} has no customer email for reminder.")
                return False

            is_urgent_5m = str(reminder_type or "2H").upper() in ("5M", "15M")
            if is_urgent_5m:
                subject = f"[Cơm Niêu An Nam] Sắp đến giờ dùng bữa (còn 5 phút) #{booking.booking_code}"
                subtitle = "Bàn và món ăn của Quý khách đã sẵn sàng trong 5 phút nữa"
                badge_text = "NHẮC HẸN TRƯỚC 5 PHÚT"
                intro_text = (
                    f"Chỉ còn khoảng <strong>5 phút nữa</strong> là đến giờ nhận bàn của Quý khách tại "
                    f"<strong>{RESTAURANT_INFO['name']}</strong>. Bàn và bếp của chúng tôi đã sẵn sàng đón tiếp!"
                )
                log_label = "5-Minute Booking Reminder Email"
            else:
                subject = f"[Cơm Niêu An Nam] Nhắc lịch hẹn dùng bữa sắp tới #{booking.booking_code}"
                subtitle = "Lời nhắc lịch hẹn dùng bữa trong 2 giờ tới"
                badge_text = "NHẮC HẸN ĐẶT BÀN"
                intro_text = (
                    f"Nhà hàng <strong>{RESTAURANT_INFO['name']}</strong> xin trân trọng nhắc Quý khách về lịch hẹn dùng bữa "
                    f"sắp diễn ra trong vòng <strong>2 giờ tới</strong>. Bàn và bếp của chúng tôi đã sẵn sàng để đón tiếp Quý khách!"
                )
                log_label = "2-Hour Booking Reminder Email"

            html_body = self._build_reminder_html(booking, subtitle, badge_text, intro_text)
            return self._dispatch_html_email(
                recipient,
                subject,
                html_body,
                booking.booking_code,
                log_label,
            )
        except Exception as e:
            logger.error(f"Failed to send reminder email to {booking.customer_email}: {e}")
            return False

    def send_manual_booking_reminder(self, booking, custom_note: str | None = None, staff_name: str = "Nhân viên") -> bool:
        """Send manual staff/admin reminder email with optional personalized note."""
        try:
            recipient = (booking.customer_email or '').strip()
            if not recipient:
                logger.warning(f"Booking {booking.booking_code} has no customer email for manual reminder.")
                return False

            cleaned_note = (custom_note or "").strip()
            safe_staff = html.escape(str(staff_name or "Nhân viên"))
            custom_note_html = ""
            if cleaned_note:
                safe_note = html.escape(cleaned_note).replace("\n", "<br>")
                custom_note_html = f"""
                <div class="note-box">
                    <div style="font-size: 13px; font-weight: bold; color: #9E3B28; margin-bottom: 4px;">
                        Lời nhắn từ {safe_staff} — {RESTAURANT_INFO['name']}:
                    </div>
                    <div style="font-size: 14px; color: #2A2421;">{safe_note}</div>
                </div>
                """

            subject = f"[Cơm Niêu An Nam] Thông báo nhắc lịch hẹn đặt bàn #{booking.booking_code}"
            subtitle = "Lời nhắc lịch hẹn từ đội ngũ phục vụ Cơm Niêu An Nam"
            badge_text = "NHẮC LỊCH ĐẶT BÀN"
            intro_text = (
                f"Nhà hàng <strong>{RESTAURANT_INFO['name']}</strong> xin trân trọng gửi lời nhắc về lịch hẹn dùng bữa của Quý khách. "
                f"Đội ngũ phục vụ của chúng tôi đang sẵn sàng chu đáo để đón tiếp Quý khách!"
            )
            html_body = self._build_reminder_html(
                booking,
                subtitle,
                badge_text,
                intro_text,
                custom_note_html=custom_note_html,
            )
            return self._dispatch_html_email(
                recipient,
                subject,
                html_body,
                booking.booking_code,
                "Manual Staff/Admin Booking Reminder Email",
            )
        except Exception as e:
            logger.error(f"Failed to send manual reminder email to {booking.customer_email}: {e}")
            return False


email_service = EmailService()
