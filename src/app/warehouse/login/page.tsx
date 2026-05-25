"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Role } from "@prisma/client";
import Input from "@/components/Input";
import Button from "@/components/Button";
import toast from "react-hot-toast";

export default function WarehouseLoginPage() {
  const router = useRouter();
  const { admin, login, loading: authLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && admin) {
      if (admin.role === Role.WAREHOUSE) {
        router.push("/admin/issues");
      } else {
        router.push("/admin/dashboard");
      }
    }
  }, [admin, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const toastId = toast.loading("กำลังเข้าสู่ระบบ...");

    try {
      const result = await login(username, password, 'ADMIN');

      if (result.success) {
        toast.success("เข้าสู่ระบบสำเร็จ!", { id: toastId });
      } else {
        toast.error(result.message || "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", { id: toastId });
      }
    } catch (error) {
      console.error(error);
      toast.error("เกิดข้อผิดพลาด กรุณาลองใหม่", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-900 p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-white/95 p-10 shadow-2xl backdrop-blur-md"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-500 text-3xl shadow-lg">
            🏭
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Warehouse Login</h1>
          <p className="mt-2 text-sm text-gray-500">เข้าสู่ระบบพนักงานโกดังเพื่อแจ้งปัญหา</p>
        </div>

        <label className="block mb-5">
          <span className="mb-2 block text-sm font-medium text-gray-700">ชื่อผู้ใช้</span>
          <Input
            type="text"
            placeholder="ชื่อผู้ใช้"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="focus:ring-2 focus:ring-emerald-400"
          />
        </label>

        <label className="block mb-8">
          <span className="mb-2 block text-sm font-medium text-gray-700">รหัสผ่าน</span>
          <Input
            type="password"
            placeholder="รหัสผ่าน"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="focus:ring-2 focus:ring-teal-400"
          />
        </label>

        <Button
          type="submit"
          disabled={loading}
          className={`w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-base font-semibold text-white shadow-lg transition duration-200 hover:scale-[1.01] ${loading ? "opacity-60 cursor-not-allowed" : "hover:shadow-2xl"}`}
        >
          {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบโกดัง"}
        </Button>
      </form>
    </main>
  );
}
