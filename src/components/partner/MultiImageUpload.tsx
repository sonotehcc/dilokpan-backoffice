"use client";

import { useState } from 'react';
import { ArrowUpTrayIcon, XMarkIcon, CameraIcon } from '@heroicons/react/24/outline';
import { useFileUpload } from '@/hooks/useFileUpload';
import CameraCapture from '@/components/CameraCapture';

interface MultiImageUploadProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
  required?: boolean;
}

export default function MultiImageUpload({
  images = [],
  onChange,
  maxImages = 10,
  required = false,
}: MultiImageUploadProps) {
  const [showCamera, setShowCamera] = useState(false);
  const { uploadFile, uploading } = useFileUpload();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) return;

    if (images.length + files.length > maxImages) {
      alert(`สามารถอัพโหลดได้สูงสุด ${maxImages} รูป`);
      return;
    }

    for (const file of files) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        alert(`ไฟล์ ${file.name} ไม่ใช่รูปภาพที่รองรับ`);
        continue;
      }

      // Validate file size (5MB)
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        alert(`ไฟล์ ${file.name} มีขนาดใหญ่เกิน 5MB`);
        continue;
      }

      try {
        const result = await uploadFile(file, {
          folder: 'partner-products',
          makePublic: true,
          endpoint: '/api/partner/upload',
          tokenKey: 'partner_token',
        });

        if (result?.url) {
          onChange([...images, result.url]);
        }
      } catch (error) {
        console.error('Upload error:', error);
        alert(`เกิดข้อผิดพลาดในการอัพโหลด ${file.name}`);
      }
    }
  };

  const handleCameraCapture = async (dataUrl: string) => {
    try {
      // Convert data URL to blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });

      const result = await uploadFile(file, {
        folder: 'partner-products',
        makePublic: true,
        endpoint: '/api/partner/upload',
        tokenKey: 'partner_token',
      });

      if (result?.url) {
        onChange([...images, result.url]);
      }

      setShowCamera(false);
    } catch (error) {
      console.error('Camera upload error:', error);
      alert('เกิดข้อผิดพลาดในการอัพโหลดรูปจากกล้อง');
    }
  };

  const handleRemove = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    onChange(newImages);
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    const newImages = [...images];
    const [removed] = newImages.splice(fromIndex, 1);
    newImages.splice(toIndex, 0, removed);
    onChange(newImages);
  };

  return (
    <div className="space-y-4">
      {/* Upload Buttons */}
      <div className="flex gap-2">
        <label className="flex-1 cursor-pointer">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-teal-500 transition-colors">
            <ArrowUpTrayIcon className="w-8 h-8 mx-auto text-gray-400 mb-2" />
            <div className="text-sm text-gray-600 font-medium">เลือกรูปจากเครื่อง</div>
            <div className="text-xs text-gray-500 mt-1">JPG, PNG, WebP (สูงสุด 5MB)</div>
          </div>
          <input
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            multiple
            onChange={handleFileUpload}
            disabled={uploading || images.length >= maxImages}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowCamera(true)}
          disabled={uploading || images.length >= maxImages}
          className="flex-1 border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-teal-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <CameraIcon className="w-8 h-8 mx-auto text-gray-400 mb-2" />
          <div className="text-sm text-gray-600 font-medium">ถ่ายรูปจากกล้อง</div>
        </button>
      </div>

      {/* Image Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {images.map((url, index) => (
            <div key={index} className="relative group aspect-square">
              <img
                src={url}
                alt={`รูปที่ ${index + 1}`}
                className="w-full h-full object-cover rounded-lg border-2 border-gray-200"
              />

              {/* Remove Button */}
              <button
                type="button"
                onClick={() => handleRemove(index)}
                className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>

              {/* Order Badge */}
              <div className="absolute top-2 left-2 px-2 py-1 bg-teal-600 text-white text-xs font-bold rounded">
                {index + 1}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Status */}
      <div className="text-sm text-gray-600">
        {uploading && <span className="text-teal-600">กำลังอัพโหลด...</span>}
        {images.length === 0 && required && (
          <span className="text-red-600">* กรุณาอัพโหลดรูปภาพอย่างน้อย 1 รูป</span>
        )}
        {images.length > 0 && (
          <span>
            อัพโหลดแล้ว {images.length} รูป {maxImages && `(สูงสุด ${maxImages} รูป)`}
          </span>
        )}
      </div>

      {/* Camera Modal */}
      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
          aspectRatio="1:1"
        />
      )}
    </div>
  );
}
