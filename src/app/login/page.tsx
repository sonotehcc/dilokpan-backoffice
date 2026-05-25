"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Role } from "@prisma/client";
import Input from "@/components/Input";
import Button from "@/components/Button";
import toast from 'react-hot-toast';

export default function AdminLogin() {
  const router = useRouter();
  const { admin, login, loading: authLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && admin) {
      if (admin.role === Role.WAREHOUSE) {
        router.push("/admin/issues");
      } else {
        router.push("/admin/dashboard");
      }
    }
  }, [admin, authLoading, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const loadingToast = toast.loading('กำลังเข้าสู่ระบบ...', {
      icon: '🔐',
    });
    
    try {
      const result = await login(username, password);

      if (result.success) {
        toast.success('เข้าสู่ระบบสำเร็จ! กำลังพาไปยัง Dashboard...', {
          icon: '🎉',
          id: loadingToast,
        });
        setTimeout(() => {
          router.push("/admin/dashboard");
        }, 1000);
      } else {
        toast.error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', {
          icon: '❌',
          id: loadingToast,
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง!', {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-tr from-pink-400 via-purple-400 to-blue-400">
        <div className="text-white text-xl font-semibold">กำลังโหลด...</div>
      </div>
    );
  }

  if (admin) {
    return null;
  }

  return (
    <main className="flex justify-center items-center min-h-screen bg-gradient-to-tr from-pink-400 via-purple-400 to-blue-400 p-6 relative">
      <form
        onSubmit={onSubmit}
        className="bg-white/90 backdrop-blur-md rounded-2xl p-10 shadow-2xl w-full max-w-sm border border-white/40 relative"
      >
        <div className="flex flex-col items-center mb-6">
          <span className="text-5xl mb-2">🚀</span>
          <h1 className="text-3xl font-bold text-gray-800 mb-1 tracking-tight">Admin Login</h1>
          <span className="text-sm text-gray-400">Welcome back, Backoffice DILOKPUN 😎</span>
        </div>
        
        <label className="block mb-4">
          <span className="block mb-1 font-medium text-gray-700">ชื่อผู้ใช้</span>
          <Input
            type="text"
            placeholder="ชื่อผู้ใช้"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="focus:ring-2 focus:ring-pink-400"
          />
        </label>
        <label className="block mb-6">
          <span className="block mb-1 font-medium text-gray-700">รหัสผ่าน</span>
          <Input
            type="password"
            placeholder="รหัสผ่าน"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="focus:ring-2 focus:ring-blue-400"
          />
        </label>
        <Button
          className={`w-full py-2 rounded-lg font-bold text-lg bg-gradient-to-r from-pink-500 to-blue-500 text-white shadow-lg hover:scale-105 hover:shadow-xl transition-all duration-200 ${loading ? "opacity-60 cursor-not-allowed" : ""}`}
          type="submit"
          disabled={loading}
        >
          {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
        </Button>
      </form>
    </main>
  );
}