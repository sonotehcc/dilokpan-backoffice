"use client";

import { useState, useEffect } from "react";
import Table from "@/components/Table";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import CameraCapture from "@/components/CameraCapture";
import { useFileUpload } from "@/hooks/useFileUpload";
import toast from 'react-hot-toast';

interface InventoryItem {
  id: number;
  barcode: string;
  name: string;
  quantity: number;
  unit: string;
  shelfLocation: string | null;
  imageUrl: string | null;
  action: string; // IN, OUT, MOVE
  fromLocation: string | null;
  toLocation: string | null;
  notes: string | null;
  transactionDateTime: string | null; // NEW
  createdAt: string;
  updatedAt: string;
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [formData, setFormData] = useState({
    barcode: "",
    name: "",
    quantity: "",
    unit: "",
    shelfLocation: "",
    imageUrl: "",
    notes: "",
  });
  const [showCamera, setShowCamera] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const { uploadImage, uploading } = useFileUpload();
  const itemsPerPage = 20;

  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  const fetchItems = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const queryParams = new URLSearchParams({
        search: searchTerm,
        status: statusFilter,
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });

      const response = await fetch(`/api/inventory?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setItems(result.data);
        setTotalItems(result.pagination.total);
      } else {
        toast.error('ไม่สามารถโหลดข้อมูลได้');
      }
    } catch (error) {
      console.error('Error fetching items:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [currentPage, searchTerm, statusFilter]);

  const handleAdd = () => {
    setFormData({
      barcode: "",
      name: "",
      quantity: "",
      unit: "",
      shelfLocation: "",
      imageUrl: "",
      notes: "",
    });
    setUploadedImage(null);
    setImagePreview("");
    setShowModal(true);
  };

  const handleCameraCapture = async (imageDataUrl: string) => {
    try {
      setImagePreview(imageDataUrl);
      const result = await uploadImage(imageDataUrl);
      setFormData({ ...formData, imageUrl: result.url });
      setShowCamera(false);
      toast.success('อัปโหลดรูปภาพสำเร็จ');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('ไม่สามารถอัปโหลดรูปภาพได้');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('กรุณาเลือกไฟล์รูปภาพ');
      return;
    }

    try {
      setUploadedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      const result = await uploadImage(file);
      setFormData({ ...formData, imageUrl: result.url });
      toast.success('อัปโหลดรูปภาพสำเร็จ');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('ไม่สามารถอัปโหลดรูปภาพได้');
    }
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
    setImagePreview("");
    setFormData({ ...formData, imageUrl: "" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.barcode || !formData.name || !formData.quantity || !formData.unit) {
      toast.error('กรุณากรอกข้อมูลที่จำเป็น');
      return;
    }

    try {
      const token = getAuthToken();
      const response = await fetch('/api/inventory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success('เพิ่มสินค้าสำเร็จ');
        setShowModal(false);
        fetchItems();
      } else {
        const result = await response.json();
        toast.error(result.error || 'เกิดข้อผิดพลาด');
      }
    } catch (error) {
      console.error('Error saving item:', error);
      toast.error('เกิดข้อผิดพลาดในการบันทึก');
    }
  };

  const handleImportClick = () => {
    setImportFile(null);
    setShowImportModal(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImportFile(e.target.files[0]);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!importFile) {
      toast.error('กรุณาเลือกไฟล์');
      return;
    }

    try {
      setImporting(true);
      const token = getAuthToken();
      const formData = new FormData();
      formData.append('file', importFile);

      const response = await fetch('/api/inventory/import', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(`นำเข้าสำเร็จ ${result.imported || 0} รายการ`);
        setShowImportModal(false);
        setImportFile(null);
        fetchItems();
      } else {
        const result = await response.json();
        toast.error(result.error || 'เกิดข้อผิดพลาดในการนำเข้า');
      }
    } catch (error) {
      console.error('Error importing:', error);
      toast.error('เกิดข้อผิดพลาดในการนำเข้าไฟล์');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    // สร้างข้อมูลตัวอย่าง - Column order: barcode, transaction, quantity, unit, name, shelfLocation, notes, imageUrl
    const template = [
      ['barcode', 'transaction', 'quantity', 'unit', 'name', 'shelfLocation', 'notes', 'imageUrl'],
      ['8851234567890', 'in256901112319-100', '100', 'ชิ้น', 'สินค้าตัวอย่าง 1', 'A1', 'หมายเหตุตัวอย่าง', 'https://example.com/image1.jpg'],
      ['8851234567891', 'out256901112330-50', '50', 'กล่อง', 'สินค้าตัวอย่าง 2', 'B2', '', ''],
      ['8851234567892', '', '75', 'แพ็ค', 'สินค้าตัวอย่าง 3', 'C3', '', ''],
    ];

    // สร้าง CSV
    const csvContent = template.map(row => row.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'inventory_template.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      IN: 'รับเข้า',
      OUT: 'เบิกออก',
      MOVE: 'ย้าย',
    };
    return labels[action] || action;
  };

  const headers = [
    { key: 'barcode', label: 'บาร์โค้ด' },
    { key: 'transactionDateTimeDisplay', label: 'Transaction' },
    { key: 'quantityDisplay', label: 'จำนวน' },
    { key: 'name', label: 'ชื่อสินค้า' },
    { key: 'shelfLocationDisplay', label: 'ตำแหน่งชั้น' },
    { key: 'notesDisplay', label: 'หมายเหตุ' },
    { key: 'imageDisplay', label: 'รูปภาพ' },
  ];

  // Transform data to add formatted fields
  const tableData = items.map(item => ({
    ...item,
    imageDisplay: item.imageUrl ? (
      <div className="group relative inline-block">
        <img
          src={item.imageUrl}
          alt={item.name}
          className="w-16 h-16 object-cover rounded cursor-pointer transition-transform hover:scale-105"
        />
        <div className="pointer-events-none absolute left-full top-0 ml-2 z-50 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <img
            src={item.imageUrl}
            alt={item.name}
            className="w-80 h-80 object-contain rounded-lg shadow-2xl border-4 border-white bg-white"
          />
        </div>
      </div>
    ) : (
      <span className="text-gray-400 text-sm">ไม่มีรูป</span>
    ),
    transactionDateTimeDisplay: item.transactionDateTime || '-',
    quantityDisplay: `${parseFloat(item.quantity.toString()).toLocaleString()} ${item.unit}`,
    shelfLocationDisplay: item.action === 'MOVE'
      ? `${item.fromLocation || '-'} → ${item.toLocation || '-'}`
      : item.shelfLocation || '-',
    actionDisplay: getActionLabel(item.action),
    createdAtDisplay: (item.transactionDateTime
      ? new Date(item.transactionDateTime)
      : new Date(item.createdAt)
    ).toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    notesDisplay: item.notes || '-',
  }));

  const totalPages = Math.ceil(totalItems / itemsPerPage);

  return (
    <ProtectedRoute permission="manage_products">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">จัดการสินค้าในคลัง (Log-based)</h1>
          <div className="flex gap-2">
            <Button onClick={handleAdd}>รับสินค้าเข้า</Button>
            <Button variant="success" onClick={handleImportClick}>Import</Button>
          </div>
        </div>

        <div className="mb-6 flex gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <Input
              type="text"
              placeholder="ค้นหาบาร์โค้ดหรือชื่อสินค้า..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <select
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">ทุกการกระทำ</option>
            <option value="IN">รับเข้า</option>
            <option value="OUT">เบิกออก</option>
            <option value="MOVE">ย้าย</option>
          </select>
        </div>

        {loading ? (
          <div className="text-center py-8">กำลังโหลด...</div>
        ) : items.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            ไม่พบข้อมูลสินค้า
          </div>
        ) : (
          <>
            <Table headers={headers} data={tableData} />

            {totalPages > 1 && (
              <div className="mt-6 flex justify-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  ก่อนหน้า
                </Button>
                <span className="px-4 py-2">
                  หน้า {currentPage} จาก {totalPages}
                </span>
                <Button
                  variant="secondary"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  ถัดไป
                </Button>
              </div>
            )}
          </>
        )}

        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <h2 className="text-2xl font-bold mb-4">รับสินค้าเข้าคลัง</h2>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-2 font-semibold">บาร์โค้ด *</label>
                    <Input
                      type="text"
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block mb-2 font-semibold">ชื่อสินค้า *</label>
                    <Input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block mb-2 font-semibold">จำนวน *</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block mb-2 font-semibold">หน่วย *</label>
                    <Input
                      type="text"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block mb-2 font-semibold">ตำแหน่งชั้นวาง</label>
                    <Input
                      type="text"
                      value={formData.shelfLocation}
                      onChange={(e) => setFormData({ ...formData, shelfLocation: e.target.value })}
                      placeholder="เช่น A, B, C1"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block mb-2 font-semibold">รูปภาพสินค้า</label>

                    {imagePreview ? (
                      <div className="space-y-3">
                        <div className="relative w-full h-64 border-2 border-gray-300 rounded-lg overflow-hidden">
                          <img
                            src={imagePreview}
                            alt="Preview"
                            className="w-full h-full object-contain"
                          />
                          <button
                            type="button"
                            onClick={handleRemoveImage}
                            className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-colors"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setShowCamera(true)}
                            disabled={uploading}
                          >
                            📷 ถ่ายรูป
                          </Button>
                          <label className="cursor-pointer inline-block">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleFileSelect}
                              className="hidden"
                              disabled={uploading}
                            />
                            <span className="inline-flex items-center justify-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed">
                              🖼️ เลือกไฟล์
                            </span>
                          </label>
                        </div>
                        <p className="text-sm text-gray-500">
                          {uploading ? "กำลังอัปโหลด..." : "คลิกเพื่อถ่ายรูปหรือเลือกไฟล์จากเครื่อง"}
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="col-span-2">
                    <label className="block mb-2 font-semibold">หมายเหตุ</label>
                    <textarea
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex gap-2 mt-6">
                  <Button type="submit">บันทึก</Button>
                  <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
                    ยกเลิก
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showCamera && (
          <CameraCapture
            onCapture={handleCameraCapture}
            onClose={() => setShowCamera(false)}
            aspectRatio="1:1"
            imageType="product"
          />
        )}

        {showImportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-lg">
              <h2 className="text-2xl font-bold mb-4">นำเข้าข้อมูลจาก Excel</h2>

              <div className="mb-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleDownloadTemplate}
                  size="sm"
                >
                  ดาวน์โหลดไฟล์ตัวอย่าง (.csv)
                </Button>
              </div>

              <form onSubmit={handleImportSubmit}>
                <div className="mb-4">
                  <label className="block mb-2 font-semibold">เลือกไฟล์ Excel</label>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    รองรับไฟล์: .xlsx, .xls, .csv
                  </p>
                </div>

                <div className="mb-4 p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm font-semibold mb-2">รูปแบบไฟล์ Excel:</p>
                  <ul className="text-sm text-gray-700 space-y-1">
                    <li>• คอลัมน์ A: บาร์โค้ด (barcode) *</li>
                    <li>• คอลัมน์ B: transaction format - รูปแบบ: {'{action}{YYYYMMDDHHmm}-{quantity}'}</li>
                    <li>• คอลัมน์ C: จำนวน (quantity) *</li>
                    <li>• คอลัมน์ D: หน่วย (unit) *</li>
                    <li>• คอลัมน์ E: ชื่อสินค้า (name) *</li>
                    <li>• คอลัมน์ F: ตำแหน่งชั้นวาง (shelfLocation)</li>
                    <li>• คอลัมน์ G: หมายเหตุ (notes)</li>
                    <li>• คอลัมน์ H: ลิ้งรูป (imageUrl)</li>
                  </ul>
                  <p className="text-xs text-gray-500 mt-2">
                    * = ฟิลด์ที่จำเป็น<br/>
                    ตัวอย่าง transaction: in256901112319-100 (รับเข้า 100 ชิ้น วันที่ 11/01/2569 เวลา 23:19)
                  </p>
                </div>

                {importFile && (
                  <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-700">
                      ไฟล์ที่เลือก: <strong>{importFile.name}</strong>
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button type="submit" disabled={importing}>
                    {importing ? 'กำลังนำเข้า...' : 'นำเข้า'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setShowImportModal(false);
                      setImportFile(null);
                    }}
                    disabled={importing}
                  >
                    ยกเลิก
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
