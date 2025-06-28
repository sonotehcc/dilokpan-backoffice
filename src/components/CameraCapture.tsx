"use client";

import { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';

interface CameraCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onClose: () => void;
  aspectRatio?: "1:1" | "16:9" | "4:3"; // กำหนด aspect ratio
  imageType?: "product" | "label" | "promotion"; // ประเภทรูปภาพ
}

export default function CameraCapture({ 
  onCapture, 
  onClose, 
  aspectRatio = "1:1",
  imageType = "product"
}: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string>("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | undefined>(undefined);
  const [currentDeviceIndex, setCurrentDeviceIndex] = useState(0);
  const [cameraPermission, setCameraPermission] = useState<
    "initial" | "requesting" | "granted" | "denied"
  >("initial");

  // กำหนดขนาดตามประเภทรูปและ aspect ratio
  const getImageDimensions = () => {
    switch (aspectRatio) {
      case "1:1":
        return { width: 1080, height: 1080 }; // สี่เหลี่ยมจัตุรัส
      case "16:9":
        return { width: 1920, height: 1080 }; // แนวนอน
      case "4:3":
        return { width: 1440, height: 1080 }; // แนวตั้งมาตรฐาน
      default:
        return { width: 1080, height: 1080 };
    }
  };

  // กำหนด CSS aspect ratio
  const getCSSAspectRatio = () => {
    switch (aspectRatio) {
      case "1:1":
        return "1/1";
      case "16:9":
        return "16/9";
      case "4:3":
        return "4/3";
      default:
        return "1/1";
    }
  };

  // ดึงรายการกล้องที่มี
  const getCameraDevices = async () => {
    try {
      setCameraPermission("requesting");
      
      // ขออนุญาตใช้กล้องก่อน
      await navigator.mediaDevices.getUserMedia({ video: true });
      
      // ดึงรายการ devices
      const mediaDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = mediaDevices.filter(device => device.kind === 'videoinput');
      
      console.log('Camera devices found:', videoDevices);
      setDevices(videoDevices);
      
      if (videoDevices.length > 0) {
        // ลำดับการเลือกกล้อง: หลัง > หน้า > ตัวแรก
        const backCamera = videoDevices.find(device => 
          device.label.toLowerCase().includes('back') ||
          device.label.toLowerCase().includes('rear') ||
          device.label.toLowerCase().includes('environment')
        );
        
        const frontCamera = videoDevices.find(device => 
          device.label.toLowerCase().includes('front') ||
          device.label.toLowerCase().includes('user') ||
          device.label.toLowerCase().includes('selfie')
        );
        
        // เลือกกล้องตามประเภทรูป
        let initialDevice;
        if (imageType === "product" || imageType === "promotion") {
          // สำหรับรูปสินค้า ใช้กล้องหลังก่อน
          initialDevice = backCamera || frontCamera || videoDevices[0];
        } else {
          // สำหรับรูปป้าย ใช้กล้องหลังก่อน
          initialDevice = backCamera || frontCamera || videoDevices[0];
        }
        
        setActiveDeviceId(initialDevice.deviceId);
        const initialIndex = videoDevices.findIndex(d => d.deviceId === initialDevice.deviceId);
        setCurrentDeviceIndex(initialIndex);
        
        console.log('Using initial camera:', initialDevice);
        
        // เริ่มต้นกล้อง
        await startCamera(initialDevice.deviceId);
      } else {
        throw new Error('No camera devices found');
      }
    } catch (error) {
      console.error('Error getting camera devices:', error);
      setCameraError('ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตการใช้งานกล้อง');
      setCameraPermission("denied");
    }
  };

  // เริ่มต้นกล้อง
  const startCamera = async (deviceId?: string) => {
    try {
      // หยุดกล้องเดิมก่อน
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const dimensions = getImageDimensions();
      
      const constraints: MediaStreamConstraints = {
        video: {
          ...(deviceId && { deviceId: { exact: deviceId } }),
          width: { ideal: dimensions.width, max: 1920 },
          height: { ideal: dimensions.height, max: 1080 },
          facingMode: deviceId ? undefined : "environment" // ใช้ facingMode ถ้าไม่มี deviceId
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      setCameraPermission("granted");
      setCameraError("");

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
        };
      }
    } catch (error) {
      console.error('Error starting camera:', error);
      setCameraError('ไม่สามารถเริ่มต้นกล้องได้');
      setCameraPermission("denied");
    }
  };

  // สลับกล้อง
  const switchCamera = async () => {
    if (devices.length > 1) {
      try {
        const nextIndex = (currentDeviceIndex + 1) % devices.length;
        const nextDevice = devices[nextIndex];
        
        setCurrentDeviceIndex(nextIndex);
        setActiveDeviceId(nextDevice.deviceId);
        
        await startCamera(nextDevice.deviceId);
        
        // แสดงข้อความแจ้ง
        const isBackCamera = nextDevice.label.toLowerCase().includes('back') ||
                            nextDevice.label.toLowerCase().includes('rear') ||
                            nextDevice.label.toLowerCase().includes('environment');
        
        const isFrontCamera = nextDevice.label.toLowerCase().includes('front') ||
                             nextDevice.label.toLowerCase().includes('user') ||
                             nextDevice.label.toLowerCase().includes('selfie');
        
        let cameraType = 'กล้องที่ ' + (nextIndex + 1);
        if (isBackCamera) cameraType = 'กล้องหลัง';
        if (isFrontCamera) cameraType = 'กล้องหน้า';
        
        toast.success(`เปลี่ยนเป็น${cameraType}แล้ว`, { icon: '🔄' });
      } catch (error) {
        console.error('Error switching camera:', error);
        toast.error('ไม่สามารถเปลี่ยนกล้องได้', { icon: '📷' });
      }
    } else {
      toast.error('ไม่มีกล้องอื่นให้เลือก', { icon: '📷' });
    }
  };

  // ถ่ายรูป
  const takePhoto = async () => {
    if (!videoRef.current || !canvasRef.current || cameraPermission !== "granted") {
      toast.error('กล้องไม่พร้อมใช้งาน', { icon: '📷' });
      return;
    }

    try {
      setLoading(true);
      
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const context = canvas.getContext("2d");
      const dimensions = getImageDimensions();

      // กำหนดขนาด canvas ตามที่ต้องการ
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;

      if (context) {
        // คำนวณการ crop ให้ได้ aspect ratio ที่ต้องการ
        const videoAspectRatio = video.videoWidth / video.videoHeight;
        const targetAspectRatio = dimensions.width / dimensions.height;

        let sourceX = 0;
        let sourceY = 0;
        let sourceWidth = video.videoWidth;
        let sourceHeight = video.videoHeight;

        if (videoAspectRatio > targetAspectRatio) {
          // วิดีโอกว้างเกินไป ให้ crop ซ้าย-ขวา
          sourceWidth = video.videoHeight * targetAspectRatio;
          sourceX = (video.videoWidth - sourceWidth) / 2;
        } else {
          // วิดีโอสูงเกินไป ให้ crop บน-ล่าง
          sourceHeight = video.videoWidth / targetAspectRatio;
          sourceY = (video.videoHeight - sourceHeight) / 2;
        }

        // วาดภาพจากวิดีโอลงบน canvas ด้วยการ crop
        context.drawImage(
          video,
          sourceX,
          sourceY,
          sourceWidth,
          sourceHeight,
          0,
          0,
          canvas.width,
          canvas.height
        );

        // แปลงเป็น data URL
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        
        onCapture(dataUrl);
        toast.success('ถ่ายรูปสำเร็จ!', { icon: '📸' });
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      toast.error('เกิดข้อผิดพลาดในการถ่ายรูป', { icon: '❌' });
    } finally {
      setLoading(false);
    }
  };

  // ปิดกล้อง
  const handleClose = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    onClose();
  };

  // ดึงชื่อกล้องปัจจุบัน
  const getCurrentCameraName = () => {
    if (!activeDeviceId || devices.length === 0) return 'กำลังโหลด...';
    
    const currentDevice = devices.find(d => d.deviceId === activeDeviceId);
    if (!currentDevice) return 'ไม่ทราบ';
    
    const isBackCamera = currentDevice.label.toLowerCase().includes('back') ||
                        currentDevice.label.toLowerCase().includes('rear') ||
                        currentDevice.label.toLowerCase().includes('environment');
    
    const isFrontCamera = currentDevice.label.toLowerCase().includes('front') ||
                         currentDevice.label.toLowerCase().includes('user') ||
                         currentDevice.label.toLowerCase().includes('selfie');
    
    if (isBackCamera) return 'กล้องหลัง';
    if (isFrontCamera) return 'กล้องหน้า';
    return `กล้องที่ ${currentDeviceIndex + 1}`;
  };

  // เริ่มต้นเมื่อ component โหลด
  useEffect(() => {
    getCameraDevices();
    
    // Cleanup เมื่อ component unmount
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
      <div className="w-full h-full max-w-md mx-4 flex flex-col">
        {/* Header */}
        <div className="text-center py-4">
          <h3 className="text-lg font-medium text-white">
            ถือโทรศัพท์แนวตั้ง เพื่อถ่ายรูป{imageType === "product" ? "สินค้า" : imageType === "label" ? "ป้ายสินค้า" : "โปรโมชั่น"}
          </h3>
          <div className="text-xs text-gray-400 mt-1">
            {getCurrentCameraName()} • อัตราส่วน {aspectRatio}
          </div>
        </div>

        {/* Camera */}
        <div className="flex-1 relative rounded-lg overflow-hidden bg-black">
          {/* หน้าจอเริ่มต้น */}
          {cameraPermission === "initial" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75 z-10">
              <div className="text-center text-white p-6">
                <div className="text-6xl mb-4">📷</div>
                <h4 className="text-lg font-medium mb-2">เตรียมพร้อมถ่ายรูp</h4>
                <p className="text-sm text-gray-300 mb-6">
                  กรุณาอนุญาตให้เข้าถึงกล้อง
                </p>
                <button
                  onClick={getCameraDevices}
                  className="bg-orange-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-orange-700 transition-all"
                >
                  🔓 เริ่มใช้งานกล้อง
                </button>
              </div>
            </div>
          )}

          {/* กำลังขออนุญาต */}
          {cameraPermission === "requesting" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75 z-10">
              <div className="text-center text-white p-6">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
                <h4 className="text-lg font-medium mb-2">กำลังขออนุญาต...</h4>
                <p className="text-sm text-gray-300">
                  กรุณากดปุ่ม "อนุญาต" ในป๊อปอัพของเบราว์เซอร์
                </p>
              </div>
            </div>
          )}

          {/* ปฏิเสธการอนุญาต */}
          {cameraPermission === "denied" && (
            <div className="absolute inset-0 flex items-center justify-center bg-red-900 bg-opacity-75 z-10">
              <div className="text-center text-white p-6">
                <div className="text-6xl mb-4">🚫</div>
                <h4 className="text-lg font-medium mb-2">ไม่สามารถเข้าถึงกล้องได้</h4>
                <p className="text-sm text-red-200 mb-4">{cameraError}</p>
                <button
                  onClick={getCameraDevices}
                  className="bg-orange-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-orange-700 transition-all"
                >
                  🔄 ลองใหม่อีกครั้ง
                </button>
              </div>
            </div>
          )}

          {/* แสดงวิดีโอ */}
          <div className="relative w-full h-full flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="object-cover rounded-lg"
              style={{
                display: cameraPermission === "granted" ? "block" : "none",
                aspectRatio: getCSSAspectRatio(),
                maxWidth: "85%",
                maxHeight: "85%",
                width: aspectRatio === "16:9" ? "100%" : "auto",
                height: aspectRatio === "16:9" ? "auto" : "100%"
              }}
            />

            {/* กรอบแสดงขอบเขตการถ่ายรูป */}
            {cameraPermission === "granted" && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div
                  className="relative border-2 border-white border-dashed rounded-lg"
                  style={{
                    aspectRatio: getCSSAspectRatio(),
                    width: aspectRatio === "16:9" ? "90%" : "85%",
                    maxHeight: "85%"
                  }}
                >
                  {/* มุมวงเล็บ */}
                  <div className="absolute -top-1 -left-1 w-6 h-6 border-l-4 border-t-4 border-white"></div>
                  <div className="absolute -top-1 -right-1 w-6 h-6 border-r-4 border-t-4 border-white"></div>
                  <div className="absolute -bottom-1 -left-1 w-6 h-6 border-l-4 border-b-4 border-white"></div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 border-r-4 border-b-4 border-white"></div>

                  {/* แสดงข้อมูลขนาดภาพ */}
                  <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-1 rounded">
                    {aspectRatio} • {getImageDimensions().width}×{getImageDimensions().height}
                  </div>
                </div>
              </div>
            )}

            {/* ปุ่มสลับกล้อง (overlay) */}
            {devices.length > 1 && cameraPermission === "granted" && (
              <button
                onClick={switchCamera}
                disabled={loading}
                className="absolute top-4 right-4 w-12 h-12 bg-black bg-opacity-60 text-white rounded-full flex items-center justify-center hover:bg-opacity-80 transition-all disabled:opacity-50 text-lg"
                title="เปลี่ยนกล้อง"
              >
                🔄
              </button>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* ปุ่มควบคุม */}
        <div className="flex gap-4 py-6 px-4">
          <button
            onClick={handleClose}
            disabled={loading}
            className="flex-1 bg-gray-600 text-white py-4 rounded-xl hover:bg-gray-700 font-medium text-lg transition-all disabled:opacity-50"
          >
            ❌ ยกเลิก
          </button>
          
          {devices.length > 1 && (
            <button
              onClick={switchCamera}
              disabled={loading || cameraPermission !== "granted"}
              className="px-4 py-4 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-all disabled:opacity-50"
              title="เปลี่ยนกล้อง"
            >
              🔄
            </button>
          )}
          
          <button
            onClick={takePhoto}
            disabled={loading || cameraPermission !== "granted"}
            className="flex-1 bg-orange-600 text-white py-4 rounded-xl hover:bg-orange-700 font-medium text-lg transition-all disabled:opacity-50"
          >
            {loading ? "📸 กำลังถ่าย..." : "📸 ถ่ายรูป"}
          </button>
        </div>
      </div>
    </div>
  );
}