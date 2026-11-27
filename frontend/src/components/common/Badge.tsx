import React from "react";
import type { BookingStatusLabel, DepositStatusLabel } from "@/types";

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: BookingStatusLabel }) {
  const tones: Record<BookingStatusLabel, string> = {
    "Đã phục vụ": "emerald",
    "Đã xác nhận": "sky",
    "Chờ đặt cọc": "amber",
    "Đã hủy": "rose",
    "No-show": "rose",
  };
  return <Badge tone={tones[status] || "neutral"}>{status}</Badge>;
}

export function DepositBadge({ status }: { status: DepositStatusLabel }) {
  return (
    <Badge
      tone={
        status === "Đã xác minh" ? "success" : status === "Chưa xác minh" ? "warning" : "neutral"
      }
    >
      {status}
    </Badge>
  );
}

