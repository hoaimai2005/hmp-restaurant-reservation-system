import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { adminApi } from "@/services/api";
import { Badge, PageIntro, PaginationBar } from "@/components/common";
import type { AuditLogEntry } from "@/types";

export function LogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const fetchLogs = () => {
    setLoading(true);
    setError("");
    adminApi
      .getLogs()
      .then((res) => {
        if (res.success && Array.isArray(res.logs)) {
          setLogs(res.logs);
        } else {
          setError("Không thể tải nhật ký hệ thống.");
        }
      })
      .catch((err) => setError(err?.message || "Bạn cần quyền Quản trị viên (Admin) để xem Audit Log."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));
  const pagedLogs = logs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <>
      <PageIntro
        title="Nhật ký hệ thống (Audit Trail)"
        description="Ghi vết thao tác giữ bàn 15 phút, webhook VietQR, tự động giải phóng bàn và phân quyền RBAC."
        actions={
          <button type="button" className="button primary" onClick={fetchLogs}>
            <RefreshCw size={15} /> Làm mới nhật ký
          </button>
        }
      />

      <section className="card">
        {error ? (
          <div className="p-6 text-center text-[#C83838] font-semibold flex flex-col items-center gap-2">
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="p-6 text-center text-[#786F6A]">Đang tải nhật ký hệ thống...</div>
        ) : logs.length === 0 ? (
          <div className="p-6 text-center text-[#786F6A]">Chưa có sự kiện nào được ghi nhận.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th className="text-center align-middle">Thời gian</th>
                    <th className="text-center align-middle">Hành động</th>
                    <th className="text-left align-middle">Tác nhân</th>
                    <th className="text-left align-middle">Chi tiết nghiệp vụ</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="text-center align-middle whitespace-nowrap text-sm text-[#786F6A]">
                        {log.timestamp}
                      </td>
                      <td className="text-center align-middle">
                        <Badge
                          tone={
                            log.action.includes("CANCEL") || log.action.includes("EXPIRED")
                              ? "danger"
                              : log.action.includes("CONFIRM") || log.action.includes("CREATED")
                                ? "success"
                                : "warning"
                          }
                        >
                          {log.action}
                        </Badge>
                      </td>
                      <td className="text-left align-middle font-semibold text-[#3B1A14]">
                        {log.user_name}
                      </td>
                      <td className="text-left align-middle text-sm text-[#4A3C35]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={logs.length}
              pagedCount={pagedLogs.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
              itemLabel="bản ghi nhật ký"
            />
          </>
        )}
      </section>
    </>
  );
}

