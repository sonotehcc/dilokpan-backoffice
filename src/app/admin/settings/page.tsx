"use client";

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import VideoUpload from '@/components/partner/VideoUpload';

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [termsText, setTermsText] = useState('');
  const [termsVersion, setTermsVersion] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState('');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/settings', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        const settings = data.data || [];

        settings.forEach((setting: any) => {
          if (setting.key === 'partner_terms_text') setTermsText(setting.value);
          if (setting.key === 'partner_terms_version') setTermsVersion(setting.value);
          if (setting.key === 'partner_video_url') setVideoUrl(setting.value);
          if (setting.key === 'partner_video_thumbnail_url') setVideoThumbnailUrl(setting.value);
        });
      }
    } catch (error) {
      console.error('Fetch error:', error);
      toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key: string, value: string) => {
    const token = localStorage.getItem('admin_token');
    const response = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ key, value }),
    });

    if (!response.ok) {
      throw new Error('Failed to update setting');
    }
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      await Promise.all([
        updateSetting('partner_terms_text', termsText),
        updateSetting('partner_terms_version', termsVersion),
        updateSetting('partner_video_url', videoUrl),
        updateSetting('partner_video_thumbnail_url', videoThumbnailUrl),
      ]);

      toast.success('บันทึกการตั้งค่าสำเร็จ');
    } catch (error) {
      console.error('Save error:', error);
      toast.error('เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVideoChange = (url: string) => {
    setVideoUrl(url);
  };

  const handleThumbnailChange = (url: string) => {
    setVideoThumbnailUrl(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">ตั้งค่าระบบ</h1>

      <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl p-4">
        <p className="text-sm text-yellow-800">
          <span className="font-bold">⚠️ คำเตือน:</span> การเปลี่ยนแปลงการตั้งค่าจะมีผลกับหน้า Login และ Register ของคู่ค้าทันที
        </p>
      </div>

      {/* Video Section */}
      <div className="bg-white rounded-xl shadow-md p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold mb-2">วิดีโอสำหรับหน้า Login/Register</h2>
          <p className="text-sm text-gray-600 mb-4">
            วิดีโอนี้จะแสดงที่หน้า Login และ Register ของคู่ค้า เพื่อแนะนำหรือสื่อสารกับคู่ค้า
          </p>
        </div>

        <VideoUpload
          videoUrl={videoUrl}
          thumbnailUrl={videoThumbnailUrl}
          onVideoChange={handleVideoChange}
          onThumbnailChange={handleThumbnailChange}
        />

        {videoUrl && (
          <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <label className="text-sm font-medium text-gray-700">URL ปัจจุบัน:</label>
            <div className="text-sm text-gray-600 break-all">{videoUrl}</div>
          </div>
        )}
      </div>

      {/* Terms & Conditions Section */}
      <div className="bg-white rounded-xl shadow-md p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold mb-2">ข้อกำหนดและเงื่อนไขสำหรับคู่ค้า</h2>
          <p className="text-sm text-gray-600 mb-4">
            ข้อความนี้จะแสดงในหน้าสมัครสมาชิกของคู่ค้า และคู่ค้าจะต้องยอมรับก่อนสมัคร
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">เวอร์ชันข้อกำหนด</label>
          <input
            type="text"
            value={termsVersion}
            onChange={(e) => setTermsVersion(e.target.value)}
            placeholder="เช่น 1.0, 2.0, 2023-12-01"
            className="w-full max-w-xs px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            เปลี่ยนเวอร์ชันนี้เมื่อมีการแก้ไขข้อกำหนดที่สำคัญ
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">เนื้อหาข้อกำหนด</label>
          <textarea
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            rows={15}
            placeholder="กรอกข้อกำหนดและเงื่อนไขสำหรับคู่ค้า..."
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
          />
          <p className="text-xs text-gray-500 mt-1">
            รองรับข้อความธรรมดา สามารถใช้ขึ้นบรรทัดใหม่ได้
          </p>
        </div>

        {/* Preview */}
        {termsText && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ตัวอย่าง</label>
            <div className="border border-gray-300 rounded-lg p-4 bg-gray-50 max-h-60 overflow-y-auto">
              <div className="text-sm text-gray-700 whitespace-pre-wrap">{termsText}</div>
            </div>
          </div>
        )}
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={submitting}
          className="px-8 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
        </button>
      </div>
    </div>
  );
}
