"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

export default function PartnerLoginPage() {
  const router = useRouter();
  const { login, user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState<string>('');
  const [videoPlaying, setVideoPlaying] = useState(false);

  const getEmbedUrl = (url: string) => {
    // Convert YouTube watch URL to embed URL
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
    if (ytMatch) {
      return `https://www.youtube.com/embed/${ytMatch[1]}`;
    }
    // Convert Vimeo URL to embed URL
    const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }
    return url;
  };

  const [formData, setFormData] = useState({
    phone: '',
    password: '',
    rememberMe: false,
  });

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && user?.userType === 'PARTNER') {
      router.push('/partner/dashboard');
    }
  }, [user, authLoading, router]);

  // Fetch video from system settings
  useEffect(() => {
    const fetchVideo = async () => {
      try {
        const [videoRes, thumbnailRes] = await Promise.all([
          fetch('/api/admin/settings?key=partner_video_url'),
          fetch('/api/admin/settings?key=partner_video_thumbnail_url'),
        ]);
        if (videoRes.ok) {
          const data = await videoRes.json();
          if (data.data?.value) setVideoUrl(data.data.value);
        }
        if (thumbnailRes.ok) {
          const data = await thumbnailRes.json();
          if (data.data?.value) setVideoThumbnailUrl(data.data.value);
        }
      } catch (error) {
        console.error('Error fetching video:', error);
      }
    };

    fetchVideo();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.phone || !formData.password) {
      toast.error('กรุณากรอกเบอร์โทรและรหัสผ่าน');
      return;
    }

    setLoading(true);

    try {
      const result = await login(formData.phone, formData.password, 'PARTNER');

      if (result.success) {
        toast.success('เข้าสู่ระบบสำเร็จ');
        router.push('/partner/dashboard');
      } else {
        toast.error(result.message || 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง');
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-teal-50 via-white to-emerald-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-teal-500 mx-auto mb-4"></div>
          <div className="text-gray-600 text-lg font-medium">กำลังโหลด...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-emerald-50">
      <div className="container mx-auto px-4 py-8">
        <div className={`flex flex-col ${videoUrl ? 'lg:flex-row lg:items-center lg:gap-10 lg:max-w-5xl lg:mx-auto' : ''}`}>
          {/* Video Section */}
          {videoUrl && (
            <div className="w-full lg:w-[480px] lg:flex-shrink-0 mb-8 lg:mb-0">
              <div className="aspect-video bg-gray-900 rounded-xl overflow-hidden shadow-2xl relative">
                {!videoPlaying ? (
                  // Thumbnail + Play button overlay
                  <button
                    type="button"
                    onClick={() => setVideoPlaying(true)}
                    className="w-full h-full relative group"
                  >
                    {videoThumbnailUrl ? (
                      <img
                        src={videoThumbnailUrl}
                        alt="วิดีโอปก"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                        <span className="text-gray-400 text-sm">คลิกเพื่อเล่นวิดีโอ</span>
                      </div>
                    )}
                    {/* Play button */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-20 h-20 bg-black/50 group-hover:bg-black/70 rounded-full flex items-center justify-center transition-colors">
                        <svg className="w-10 h-10 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </button>
                ) : videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be') || videoUrl.includes('vimeo.com') ? (
                  <iframe
                    src={`${getEmbedUrl(videoUrl)}?autoplay=1`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    autoFocus
                  />
                ) : (
                  <video controls autoPlay className="w-full h-full" poster={videoThumbnailUrl || undefined}>
                    <source src={videoUrl} />
                    เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอ
                  </video>
                )}
              </div>
            </div>
          )}

          {/* Login Card */}
          <div className={`w-full ${videoUrl ? 'lg:w-96 lg:flex-shrink-0' : 'max-w-md mx-auto'}`}>
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-teal-700 mb-2">เข้าสู่ระบบคู่ค้า</h1>
              <p className="text-gray-600">ยินดีต้อนรับกลับมา</p>
            </div>

            <div className="bg-white rounded-xl shadow-lg p-8">
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Phone */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    เบอร์โทรศัพท์
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="0812345678"
                    maxLength={10}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    required
                  />
                </div>

                {/* Password */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    รหัสผ่าน
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent pr-12"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showPassword ? (
                        <EyeSlashIcon className="w-5 h-5" />
                      ) : (
                        <EyeIcon className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
                </button>

                {/* Register Link */}
                <div className="text-center pt-4 border-t border-gray-200">
                  <p className="text-sm text-gray-600">
                    ยังไม่มีบัญชี?{' '}
                    <Link
                      href="/partner/register"
                      className="text-teal-600 hover:text-teal-700 font-medium"
                    >
                      สมัครสมาชิก
                    </Link>
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
