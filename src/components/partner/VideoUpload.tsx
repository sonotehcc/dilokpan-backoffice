"use client";

import { useState } from 'react';
import { ArrowUpTrayIcon, LinkIcon, XMarkIcon, PlayIcon } from '@heroicons/react/24/outline';
import { isValidVideoUrl, getVideoEmbedUrl } from '@/lib/validation';
import { useFileUpload } from '@/hooks/useFileUpload';

interface VideoUploadProps {
  videoUrl?: string;
  thumbnailUrl?: string;
  onVideoChange?: (url: string) => void;
  onThumbnailChange?: (url: string) => void;
  showThumbnail?: boolean;
}

export default function VideoUpload({
  videoUrl,
  thumbnailUrl,
  onVideoChange,
  onThumbnailChange,
  showThumbnail = true,
}: VideoUploadProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState(videoUrl || '');
  const [urlError, setUrlError] = useState('');
  const { uploadFile, uploading, progress } = useFileUpload();

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'];
    if (!validTypes.includes(file.type)) {
      alert('รองรับเฉพาะไฟล์วิดีโอ (MP4, MOV, WebM, AVI)');
      return;
    }

    // Validate file size (500MB)
    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      alert('ไฟล์วิดีโอต้องมีขนาดไม่เกิน 500MB');
      return;
    }

    try {
      const result = await uploadFile(file, {
        folder: 'videos',
        makePublic: true,
      });

      if (result?.url && onVideoChange) {
        onVideoChange(result.url);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('เกิดข้อผิดพลาดในการอัพโหลดวิดีโอ');
    }
  };

  // Handle thumbnail upload
  const handleThumbnailUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      alert('รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WebP)');
      return;
    }

    // Validate file size (5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      alert('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5MB');
      return;
    }

    try {
      const result = await uploadFile(file, {
        folder: 'partner-media',
        makePublic: true,
      });

      if (result?.url && onThumbnailChange) {
        onThumbnailChange(result.url);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('เกิดข้อผิดพลาดในการอัพโหลดรูปภาพ');
    }
  };

  // Handle URL submit
  const handleUrlSubmit = () => {
    if (!urlInput.trim()) {
      setUrlError('กรุณาใส่ URL วิดีโอ');
      return;
    }

    if (!isValidVideoUrl(urlInput)) {
      setUrlError('URL วิดีโอไม่ถูกต้อง (รองรับ YouTube, Vimeo, หรือลิงก์วิดีโอโดยตรง)');
      return;
    }

    setUrlError('');
    if (onVideoChange) {
      onVideoChange(urlInput);
    }
  };

  // Get embed URL for preview
  const embedUrl = videoUrl ? getVideoEmbedUrl(videoUrl) : null;

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="flex border border-gray-300 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
            mode === 'upload'
              ? 'bg-teal-600 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <ArrowUpTrayIcon className="w-5 h-5 inline mr-2" />
          อัพโหลดวิดีโอ
        </button>
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
            mode === 'url'
              ? 'bg-teal-600 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <LinkIcon className="w-5 h-5 inline mr-2" />
          ใส่ลิงก์วิดีโอ
        </button>
      </div>

      {/* Upload Mode */}
      {mode === 'upload' && (
        <div>
          <label className="block">
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-teal-500 transition-colors cursor-pointer">
              {uploading ? (
                <div>
                  <div className="text-teal-600 mb-2">กำลังอัพโหลด...</div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-teal-600 h-2 rounded-full transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="text-sm text-gray-600 mt-1">{progress}%</div>
                </div>
              ) : (
                <>
                  <ArrowUpTrayIcon className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                  <div className="text-gray-700 font-medium mb-1">
                    คลิกเพื่อเลือกไฟล์วิดีโอ
                  </div>
                  <div className="text-sm text-gray-500">
                    รองรับ MP4, MOV, WebM, AVI (สูงสุด 500MB)
                  </div>
                </>
              )}
            </div>
            <input
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-msvideo"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* URL Mode */}
      {mode === 'url' && (
        <div>
          <div className="flex gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setUrlError('');
              }}
              placeholder="https://www.youtube.com/watch?v=... หรือ https://vimeo.com/..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
            <button
              type="button"
              onClick={handleUrlSubmit}
              className="px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium"
            >
              ยืนยัน
            </button>
          </div>
          {urlError && <div className="text-sm text-red-600 mt-1">{urlError}</div>}
          <div className="text-xs text-gray-500 mt-2">
            รองรับ YouTube, Vimeo หรือลิงก์วิดีโอโดยตรง
          </div>
        </div>
      )}

      {/* Video Preview */}
      {videoUrl && embedUrl && (
        <div className="relative">
          <div className="aspect-video bg-black rounded-lg overflow-hidden">
            {embedUrl.includes('youtube.com') || embedUrl.includes('vimeo.com') ? (
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video controls className="w-full h-full">
                <source src={embedUrl} />
                เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอ
              </video>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (onVideoChange) onVideoChange('');
              setUrlInput('');
            }}
            className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Thumbnail Upload */}
      {showThumbnail && videoUrl && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            รูปปก/Thumbnail {!thumbnailUrl && <span className="text-red-500">*</span>}
          </label>
          {thumbnailUrl ? (
            <div className="relative inline-block">
              <img
                src={thumbnailUrl}
                alt="Thumbnail"
                className="w-48 h-auto rounded-lg border border-gray-300"
              />
              <button
                type="button"
                onClick={() => onThumbnailChange && onThumbnailChange('')}
                className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="cursor-pointer">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-teal-500 transition-colors inline-block w-48">
                <ArrowUpTrayIcon className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                <div className="text-sm text-gray-600">อัพโหลดรูปปก</div>
                <div className="text-xs text-gray-500 mt-1">JPG, PNG (สูงสุด 5MB)</div>
                <div className="text-xs text-teal-600 mt-1 font-medium">แนะนำ 1280×720px (16:9)</div>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleThumbnailUpload}
                className="hidden"
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
