import { useState } from 'react';
import toast from 'react-hot-toast';

export interface UploadOptions {
  folder?: string;
  makePublic?: boolean;
  generateUniqueName?: boolean;
  prefix?: string;
  endpoint?: string;
  tokenKey?: string;
}

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  contentType: string;
  originalName: string;
  folder: string;
  uploadedBy: string;
  uploadedAt: string;
}

export function useFileUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const getAuthToken = (tokenKey = 'admin_token') => {
    return localStorage.getItem(tokenKey);
  };

  // Universal upload function
  const uploadFile = async (
    file: File | string, // File or data URL
    options: UploadOptions = {}
  ): Promise<UploadResult> => {
    const {
      folder = 'attachments',
      makePublic = true,
      generateUniqueName = true,
      prefix,
      endpoint = '/api/upload',
      tokenKey = 'admin_token',
    } = options;

    const loadingToast = toast.loading('กำลังอัปโหลดไฟล์...', {
      icon: '📤',
    });

    try {
      setUploading(true);
      setProgress(0);

      const token = getAuthToken(tokenKey);
      const formData = new FormData();

      if (typeof file === 'string') {
        // Convert data URL to blob
        const response = await fetch(file);
        const blob = await response.blob();
        const fileName = `camera-${Date.now()}.jpg`;
        formData.append('file', blob, fileName);
      } else {
        formData.append('file', file);
      }

      formData.append('folder', folder);
      formData.append('makePublic', makePublic.toString());
      formData.append('generateUniqueName', generateUniqueName.toString());
      if (prefix) formData.append('prefix', prefix);

      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 90));
      }, 100);

      const uploadResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (uploadResponse.ok) {
        const result = await uploadResponse.json();
        
        if (result.success) {
          toast.success('อัปโหลดไฟล์สำเร็จ!', {
            icon: '✅',
            id: loadingToast,
          });
          return result.data;
        } else {
          throw new Error(result.error || 'Upload failed');
        }
      } else {
        const error = await uploadResponse.json();
        throw new Error(error.error || 'Failed to upload file');
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      toast.error(`เกิดข้อผิดพลาด: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        icon: '❌',
        id: loadingToast,
      });
      throw error;
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  // Employee image upload (using universal API)
  const uploadEmployeeImage = async (file: File | string, employeeId?: string): Promise<UploadResult> => {
    return uploadFile(file, {
      folder: 'employee-profiles',
      prefix: employeeId ? `emp-${employeeId}` : 'employee'
    });
  };

  // Document upload
  const uploadDocument = async (file: File, type?: string): Promise<UploadResult> => {
    return uploadFile(file, {
      folder: 'documents',
      makePublic: false, // Documents are usually private
      prefix: type
    });
  };

  // General image upload
  const uploadImage = async (file: File | string): Promise<UploadResult> => {
    return uploadFile(file, {
      folder: 'images'
    });
  };

  // Get upload configuration
  const getUploadConfig = async () => {
    try {
      const token = getAuthToken();
      const response = await fetch('/api/upload', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        return result.data;
      } else {
        throw new Error('Failed to get upload config');
      }
    } catch (error) {
      console.error('Error getting upload config:', error);
      toast.error('ไม่สามารถโหลดการตั้งค่าการอัปโหลดได้', {
        icon: '⚙️',
      });
      throw error;
    }
  };

  return {
    uploading,
    progress,
    uploadFile,
    uploadEmployeeImage,
    uploadDocument,
    uploadImage,
    getUploadConfig
  };
}