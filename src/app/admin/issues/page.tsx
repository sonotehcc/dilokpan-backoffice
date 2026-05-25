"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Role } from "@prisma/client";
import toast from "react-hot-toast";

interface IssueReport {
  id: number;
  bannerImage: string | null;
  name: string | null;
  phone: string | null;
  department: string | null;
  description: string;
  createdAt: string;
}

export default function AdminIssuesPage() {
  const router = useRouter();
  const { admin, loading: authLoading } = useAuth();
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && admin && admin.role !== Role.SUPER_ADMIN && admin.role !== Role.WAREHOUSE) {
      router.replace("/admin/dashboard");
    }
  }, [admin, authLoading, router]);

  useEffect(() => {
    if (!authLoading && admin) {
      if (admin.role === Role.SUPER_ADMIN) {
        fetchIssues();
      } else {
        setLoading(false);
      }
    }
  }, [admin, authLoading]);

  const fetchIssues = async () => {
    try {
      const token = localStorage.getItem("admin_token");
      const res = await fetch("/api/admin/issues", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setIssues(data.data || []);
      } else {
        toast.error("เกิดข้อผิดพลาดในการโหลดข้อมูล");
      }
    } catch {
      toast.error("เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setBannerFile(null);
    setBannerPreview(null);
    setName("");
    setPhone("");
    setDepartment("");
    setDescription("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast.error("กรุณากรอกรายละเอียดปัญหา");
      return;
    }

    setSubmitting(true);
    const loadingToast = toast.loading("กำลังส่งรายงาน...");

    try {
      const formData = new FormData();
      if (bannerFile) formData.append("bannerImage", bannerFile);
      formData.append("description", description.trim());
      if (name.trim()) formData.append("name", name.trim());
      if (phone.trim()) formData.append("phone", phone.trim());
      if (department.trim()) formData.append("department", department.trim());

      const token = localStorage.getItem("admin_token");
      const res = await fetch("/api/admin/issues", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        toast.success("ส่งรายงานปัญหาสำเร็จ!", { id: loadingToast });
        resetForm();
      } else {
        const data = await res.json();
        toast.error(data.error || "เกิดข้อผิดพลาด", { id: loadingToast });
      }
    } catch {
      toast.error("เกิดข้อผิดพลาด กรุณาลองใหม่", { id: loadingToast });
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex justify-center p-20">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!admin) return null;

  if (admin.role === Role.WAREHOUSE) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 shadow-lg">
            <span className="text-3xl">🛠️</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-800">แจ้งปัญหาโกดัง</h1>
            <p className="text-sm text-gray-500">ส่งปัญหาที่พบในโกดังของคุณ</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <label className="block text-sm font-medium text-gray-700 mb-3">รูป Banner <span className="text-red-500">*</span></label>
            <div
              onClick={() => document.getElementById('banner-upload')?.click()}
              className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${bannerPreview ? 'border-teal-300 bg-teal-50' : 'border-gray-200 bg-gray-50 hover:border-teal-300 hover:bg-teal-50'}`}
            >
              {bannerPreview ? (
                <img src={bannerPreview} alt="Banner preview" className="mx-auto h-52 w-full max-w-xl object-cover rounded-2xl" />
              ) : (
                <>
                  <p className="text-3xl">🖼️</p>
                  <p className="mt-3 text-sm font-medium text-gray-700">คลิกเพื่ออัปโหลดรูปภาพ</p>
                  <p className="text-xs text-gray-400">PNG, JPG, WEBP</p>
                </>
              )}
            </div>
            <input
              id="banner-upload"
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleBannerChange}
              className="hidden"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-gray-700">ชื่อผู้แจ้ง</span>
              <input
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ชื่อ-นามสกุล"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">เบอร์โทร</span>
              <input
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812345678"
              />
            </label>
            <label className="block lg:col-span-2">
              <span className="text-sm font-medium text-gray-700">แผนก</span>
              <input
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="แผนก"
              />
            </label>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <label className="block text-sm font-medium text-gray-700 mb-3">รายละเอียดปัญหา <span className="text-red-500">*</span></label>
            <textarea
              rows={8}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
              placeholder="กรอกรายละเอียดปัญหาที่พบ"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-2xl bg-emerald-500 px-6 py-3 text-white shadow-lg transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {submitting ? 'กำลังส่ง...' : 'ส่งรายงานปัญหา'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (admin.role !== Role.SUPER_ADMIN) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 shadow-lg">
          <span className="text-3xl">🛠️</span>
        </div>
        <div>
          <h1 className="text-3xl font-bold text-gray-800">รายงานปัญหา</h1>
          <p className="text-sm text-gray-500">ปัญหาที่พนักงานแจ้ง ({issues.length} รายการ)</p>
        </div>
      </div>

      {issues.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl bg-white py-20 shadow-sm">
          <span className="text-6xl">📭</span>
          <p className="mt-4 text-lg font-medium text-gray-500">ยังไม่มีรายงานปัญหา</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className="overflow-hidden rounded-2xl bg-white shadow-sm hover:shadow-md transition-shadow duration-200"
            >
              {issue.bannerImage ? (
                <img
                  src={issue.bannerImage}
                  alt="Banner"
                  className="h-44 w-full object-cover"
                />
              ) : (
                <div className="flex h-44 w-full items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                  <span className="text-5xl text-gray-300">🖼️</span>
                </div>
              )}

              <div className="p-5 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {issue.name && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                      👤 {issue.name}
                    </span>
                  )}
                  {issue.phone && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                      📞 {issue.phone}
                    </span>
                  )}
                  {issue.department && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-purple-700">
                      🏢 {issue.department}
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-rose-50 p-3">
                  <p className="text-xs font-semibold text-rose-600 mb-1">ปัญหาที่พบ</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{issue.description}</p>
                </div>

                <p className="text-right text-xs text-gray-400">
                  {new Date(issue.createdAt).toLocaleString("th-TH", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
