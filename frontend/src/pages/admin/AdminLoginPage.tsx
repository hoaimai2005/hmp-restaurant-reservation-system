import React, { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { adminApi } from "@/services/api";
import type { AuthUser } from "@/types";

export function AdminLoginPage({
  onLoginSuccess,
}: {
  onLoginSuccess: (user: AuthUser) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Vui lòng nhập tên đăng nhập hoặc email và mật khẩu!");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await adminApi.login(username.trim(), password.trim());
      if (res.success && res.user) {
        onLoginSuccess(res.user as AuthUser);
      } else {
        setError(res.message || "Tên đăng nhập hoặc mật khẩu không chính xác!");
      }
    } catch (err: any) {
      setError(err?.message || "Tên đăng nhập hoặc mật khẩu không chính xác!");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError("");
  };

  return (
    <div className="bg-[#F8F6F3] min-h-screen flex items-center justify-center p-4 sm:p-6 text-base">
      {/* 2-Column Card matching Wireframe 3.3.4 / login.html */}
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-xl overflow-hidden border border-[#EBE5DF] grid grid-cols-1 md:grid-cols-2">
        {/* Left Column: Visual Image Banner with Logo Badge */}
        <div className="relative min-h-[260px] md:min-h-[540px] bg-[#3B1A14] overflow-hidden flex flex-col justify-between p-6">
          {/* Background Image with Overlay */}
          <img
            src="/assets/image/restaurant-interior.jpg"
            alt="Không Gian Cơm Niêu An Nam"
            className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#3B1A14] via-[#3B1A14]/40 to-transparent" />

          {/* Top-Left Logo Badge */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center space-x-3 bg-white/95 backdrop-blur-sm border border-[#EBE5DF] px-4 py-2.5 rounded-2xl shadow-md w-fit">
              <img
                src="/assets/image/logo.jpg"
                alt="Logo Cơm Niêu An Nam"
                className="w-10 h-10 rounded-xl object-cover border border-[#9E3B28]"
              />
              <div>
                <span className="block text-xs font-black tracking-wider text-[#3B1A14] uppercase leading-none">
                  CƠM NIÊU
                </span>
                <span className="block text-sm font-black tracking-widest text-[#9E3B28] uppercase mt-0.5">
                  AN NAM
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Left Tagline */}
          <div className="relative z-10 text-white">
            <span className="text-sm uppercase tracking-widest text-amber-200 font-semibold block mb-1">
              Ẩm Thực Truyền Thống Việt
            </span>
            <p className="text-sm text-white/90 leading-relaxed max-w-xs font-medium m-0">
              Hệ thống quản lý đặt bàn &amp; điều phối phục vụ theo thời gian thực.
            </p>
          </div>
        </div>

        {/* Right Column: Login Form */}
        <div className="p-8 sm:p-10 flex flex-col justify-between bg-white">
          <div>
            {/* Single subtle back-to-client link */}
            <div className="mb-5">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#786F6A] hover:text-[#9E3B28] px-3 py-1.5 -ml-3 rounded-lg hover:bg-[#F8F6F3] transition-colors no-underline"
              >
                <ArrowLeft size={16} />
                <span>Quay lại trang khách hàng</span>
              </Link>
            </div>

            {/* Centered Heading Titles */}
            <div className="text-center mb-6">
              <h1 className="text-2xl sm:text-3xl font-black text-[#2A2421] tracking-tight uppercase m-0">
                ĐĂNG NHẬP
              </h1>
              <h2 className="text-sm font-bold text-[#9E3B28] tracking-widest uppercase mt-1 mb-0">
                HỆ THỐNG QUẢN LÝ
              </h2>
              <p className="text-sm text-[#786F6A] mt-2 font-medium mb-0">
                Dành cho nhân viên Nhà hàng Cơm Niêu An Nam
              </p>
            </div>

            {/* Alert / Error Message */}
            {error && (
              <div className="mb-4 p-3.5 rounded-xl text-sm font-semibold bg-[#FDECEE] text-[#C83838] border border-[#C83838]/30">
                {error}
              </div>
            )}

            {/* Form Fields */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input 1: Username / Email */}
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 pl-4 flex items-center text-[#786F6A]">
                  <User size={18} />
                </span>
                <input
                  id="usernameField"
                  type="text"
                  name="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tên đăng nhập hoặc email"
                  className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl pl-12 pr-4 py-3.5 text-base font-medium text-[#2A2421] placeholder-[#786F6A]/70 focus:outline-none focus:ring-2 focus:ring-[#9E3B28] focus:bg-white transition-all"
                />
              </div>

              {/* Input 2: Password + Eye Toggle */}
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 pl-4 flex items-center text-[#786F6A]">
                  <Lock size={18} />
                </span>
                <input
                  id="passwordField"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu"
                  className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl pl-12 pr-12 py-3.5 text-base font-medium text-[#2A2421] placeholder-[#786F6A]/70 focus:outline-none focus:ring-2 focus:ring-[#9E3B28] focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#786F6A] hover:text-[#2A2421] bg-transparent border-0 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* Row: Ghi nhớ đăng nhập | Quên mật khẩu? */}
              <div className="flex items-center justify-between text-sm text-[#786F6A] pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-4 h-4 accent-[#9E3B28] rounded border-[#EBE5DF] focus:ring-[#9E3B28]"
                  />
                  <span>Ghi nhớ đăng nhập</span>
                </label>
                <a
                  href="#forgot"
                  onClick={(e) => {
                    e.preventDefault();
                    window.alert("Vui lòng liên hệ quản trị viên IT để cấp lại mật khẩu!");
                  }}
                  className="text-[#786F6A] hover:text-[#9E3B28] underline underline-offset-2 font-medium"
                >
                  Quên mật khẩu?
                </a>
              </div>

              {/* Primary Action Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 mt-1 rounded-xl bg-[#3B1A14] hover:bg-[#2A120E] disabled:opacity-60 text-white font-bold text-base shadow-md transition-colors flex items-center justify-center border-0 cursor-pointer"
              >
                <span>{loading ? "Đang xác thực..." : "Đăng nhập"}</span>
              </button>
            </form>

            {/* Quick Fill Accounts (from original login.html) */}
            <div className="mt-5 pt-4 border-t border-[#EBE5DF]/80">
              <span className="text-xs font-bold text-[#786F6A] uppercase tracking-wider block mb-2.5 text-center">
                Tài khoản mẫu kiểm thử:
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => quickFill("admin", "Admin@123")}
                  className="py-2.5 px-3 rounded-xl bg-[#FDF6E7] hover:bg-amber-100 border border-[#C87A14]/30 text-[#C87A14] text-sm sm:text-base font-bold transition-colors text-center cursor-pointer"
                >
                  Admin (Quản trị)
                </button>
                <button
                  type="button"
                  onClick={() => quickFill("staff", "Staff@123")}
                  className="py-2.5 px-3 rounded-xl bg-[#EAF5EC] hover:bg-emerald-100 border border-[#228B45]/30 text-[#228B45] text-sm sm:text-base font-bold transition-colors text-center cursor-pointer"
                >
                  Staff (Nhân viên)
                </button>
              </div>
            </div>
          </div>

          {/* Card Footer */}
          <div className="pt-6 border-t border-[#EBE5DF]/80 mt-6 flex items-center justify-between text-sm text-[#786F6A]">
            <span>Hệ thống quản lý đặt bàn – Cơm Niêu An Nam</span>
            <a
              href="mailto:annamquandn@gmail.com"
              title="Hỗ trợ qua Email"
              className="text-[#786F6A] hover:text-[#9E3B28] inline-flex items-center gap-1.5 text-xs font-semibold no-underline"
            >
              <Mail size={16} />
              <span>Hỗ trợ</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
