"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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

interface GroupedInventory {
  barcode: string;
  name: string;
  unit: string;
  shelfLocation: string | null;
  totalQuantity: number;
  transactionCount: number;
  lastUpdated: Date;
  lastTransactionDateTime: string | null;
}


export default function InventoryPage() {
  const router = useRouter();
  const [items, setItems] = useState<GroupedInventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({
    current: 0,
    total: 0,
    imported: 0,
    errors: 0,
    percentage: 0,
  });
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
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
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });

      const response = await fetch(`/api/inventory/summary?${queryParams}`, {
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
  }, [currentPage, searchTerm]);

  const handleViewDetails = (item: GroupedInventory) => {
    const location = item.shelfLocation || '';
    router.push(`/admin/inventory/${encodeURIComponent(item.barcode)}?location=${encodeURIComponent(location)}`);
  };

  const handleViewLocation = (location: string) => {
    if (location && location !== '-') {
      router.push(`/admin/inventory/location/${encodeURIComponent(location)}`);
    }
  };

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
    setImportProgress({ current: 0, total: 0, imported: 0, errors: 0, percentage: 0 });
    setImportErrors([]);
    setShowImportModal(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImportFile(e.target.files[0]);
    }
  };

  const handleCancelImport = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setImporting(false);
      toast('ยกเลิกการนำเข้าแล้ว', { icon: 'ℹ️' });
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!importFile) {
      toast.error('กรุณาเลือกไฟล์');
      return;
    }

    // สร้าง AbortController สำหรับการยกเลิก
    const controller = new AbortController();
    setAbortController(controller);

    try {
      setImporting(true);
      setImportProgress({ current: 0, total: 0, imported: 0, errors: 0, percentage: 0 });
      setImportErrors([]);

      const token = getAuthToken();
      const formData = new FormData();
      formData.append('file', importFile);

      const response = await fetch('/api/inventory/import-stream', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error('เกิดข้อผิดพลาดในการนำเข้า');
      }

      // อ่าน SSE stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('ไม่สามารถอ่าน response ได้');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));

            if (data.type === 'progress') {
              setImportProgress({
                current: data.current,
                total: data.total,
                imported: data.imported,
                errors: data.errors,
                percentage: data.percentage,
              });
            } else if (data.type === 'complete') {
              if (data.errors && data.errors.length > 0) {
                setImportErrors(data.errors);
                toast.success(data.message + ' (มีข้อผิดพลาดบางรายการ)');
              } else {
                toast.success(data.message);
                setShowImportModal(false);
                setImportFile(null);
                setImportProgress({ current: 0, total: 0, imported: 0, errors: 0, percentage: 0 });
              }
              fetchItems();
            } else if (data.type === 'error') {
              toast.error(data.error);
            }
          }
        }
      }

    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Import cancelled by user');
      } else {
        console.error('Error importing:', error);
        toast.error('เกิดข้อผิดพลาดในการนำเข้าไฟล์');
      }
    } finally {
      setImporting(false);
      setAbortController(null);
    }
  };

  const handleDownloadTemplate = () => {
    // สร้างข้อมูลตัวอย่าง - Column order: barcode, transaction, quantity, unit, name, shelfLocation, notes, imageUrl
    const template = [
      ['barcode', 'transaction', 'quantity', 'unit', 'name', 'shelfLocation', 'notes', 'imageUrl'],
      ['8851234567890', 'in256901112319-001', '100', 'ชิ้น', 'สินค้าตัวอย่าง 1', 'A1', 'รับเข้า', 'https://example.com/image1.jpg'],
      ['8851234567891', 'out256901112330-002', '-50', 'กล่อง', 'สินค้าตัวอย่าง 2', 'B2', 'เบิกออก', ''],
      ['8851234567892', '', '75', 'แพ็ค', 'สินค้าตัวอย่าง 3', 'C3', 'ไม่มี transaction', ''],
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

  const headers = [
    { key: 'barcode', label: 'บาร์โค้ด' },
    { key: 'quantityDisplay', label: 'จำนวน' },
    { key: 'unitDisplay', label: 'หน่วย' },
    { key: 'name', label: 'ชื่อสินค้า' },
    { key: 'shelfLocationDisplay', label: 'ตำแหน่งชั้น' },
    { key: 'notesDisplay', label: 'หมายเหตุ' },
  ];

  // Transform data to add formatted fields
  const tableData = items.map(item => ({
    ...item,
    barcode: (
      <button
        onClick={() => handleViewDetails(item)}
        className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
      >
        {item.barcode}
      </button>
    ),
    transactionDateTimeDisplay: item.lastTransactionDateTime || '-',
    quantityDisplay: item.totalQuantity.toLocaleString(),
    unitDisplay: item.unit,
    shelfLocationDisplay: item.shelfLocation ? (
      <button
        onClick={() => handleViewLocation(item.shelfLocation!)}
        className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
      >
        {item.shelfLocation}
      </button>
    ) : '-',
    notesDisplay: '-', // หมายเหตุจะแสดงในหน้า detail
  }));

  return (
    <ProtectedRoute permission="manage_products">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <h1 className="text-2xl sm:text-3xl font-bold">จัดการสินค้าในคลัง</h1>
            <div className="flex gap-2">
              <Button onClick={handleAdd} className="flex-1 sm:flex-none">รับสินค้าเข้า</Button>
              <Button variant="success" onClick={handleImportClick} className="flex-1 sm:flex-none">Import</Button>
            </div>
          </div>
        </div>

        <div className="mb-6">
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

        {loading ? (
          <div className="text-center py-8">กำลังโหลด...</div>
        ) : items.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            ไม่พบข้อมูลสินค้า
          </div>
        ) : (
          <Table
            headers={headers}
            data={tableData}
            itemsPerPage={itemsPerPage}
            totalItems={totalItems}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
          />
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
                    <li>• คอลัมน์ B: transaction - รูปแบบ: {'{action}{YYYYMMDDHHmm}-{ลำดับที่}'}</li>
                    <li>• คอลัมน์ C: จำนวน (quantity) * - ใช้เลขบวกสำหรับรับเข้า, เลขลบสำหรับเบิกออก</li>
                    <li>• คอลัมน์ D: หน่วย (unit) *</li>
                    <li>• คอลัมน์ E: ชื่อสินค้า (name) *</li>
                    <li>• คอลัมน์ F: ตำแหน่งชั้นวาง (shelfLocation)</li>
                    <li>• คอลัมน์ G: หมายเหตุ (notes)</li>
                    <li>• คอลัมน์ H: ลิ้งรูป (imageUrl)</li>
                  </ul>
                  <p className="text-xs text-gray-500 mt-2">
                    * = ฟิลด์ที่จำเป็น<br/>
                    ตัวอย่าง transaction: in256901112319-001 (รับเข้า วันที่ 11/01/2569 เวลา 23:19 ลำดับที่ 001)<br/>
                    หมายเหตุ: จำนวนสินค้าจริงใช้จากคอลัมน์ C, transaction เป็นเพียงรหัสอ้างอิง
                  </p>
                </div>

                {importFile && !importing && (
                  <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-700">
                      ไฟล์ที่เลือก: <strong>{importFile.name}</strong>
                    </p>
                  </div>
                )}

                {importing && (
                  <div className="mb-4 space-y-3">
                    {/* Progress Bar */}
                    <div className="relative pt-1">
                      <div className="flex mb-2 items-center justify-between">
                        <div>
                          <span className="text-xs font-semibold inline-block text-blue-600">
                            กำลังนำเข้า...
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-semibold inline-block text-blue-600">
                            {importProgress.percentage}%
                          </span>
                        </div>
                      </div>
                      <div className="overflow-hidden h-3 mb-4 text-xs flex rounded bg-blue-200">
                        <div
                          style={{ width: `${importProgress.percentage}%` }}
                          className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-blue-500 transition-all duration-300"
                        ></div>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div className="bg-gray-50 p-2 rounded text-center">
                        <div className="font-semibold text-gray-700">{importProgress.current.toLocaleString()}</div>
                        <div className="text-xs text-gray-500">ดำเนินการแล้ว</div>
                      </div>
                      <div className="bg-green-50 p-2 rounded text-center">
                        <div className="font-semibold text-green-700">{importProgress.imported.toLocaleString()}</div>
                        <div className="text-xs text-green-600">สำเร็จ</div>
                      </div>
                      <div className="bg-red-50 p-2 rounded text-center">
                        <div className="font-semibold text-red-700">{importProgress.errors.toLocaleString()}</div>
                        <div className="text-xs text-red-600">ข้อผิดพลาด</div>
                      </div>
                    </div>

                    {importProgress.total > 0 && (
                      <div className="text-center text-xs text-gray-600">
                        ทั้งหมด {importProgress.total.toLocaleString()} รายการ
                      </div>
                    )}
                  </div>
                )}

                {/* Error List */}
                {importErrors.length > 0 && (
                  <div className="mb-4 max-h-60 overflow-y-auto">
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-semibold text-red-800">
                          รายการที่มีข้อผิดพลาด ({importErrors.length} รายการ)
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            const errorText = importErrors.join('\n');
                            navigator.clipboard.writeText(errorText);
                            toast.success('คัดลอกรายการข้อผิดพลาดแล้ว');
                          }}
                          className="text-xs text-red-600 hover:text-red-800 underline"
                        >
                          คัดลอกทั้งหมด
                        </button>
                      </div>
                      <ul className="text-xs text-red-700 space-y-1">
                        {importErrors.map((error, index) => (
                          <li key={index} className="font-mono">• {error}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  {importing ? (
                    <Button
                      type="button"
                      variant="danger"
                      onClick={handleCancelImport}
                    >
                      ยกเลิกการนำเข้า
                    </Button>
                  ) : (
                    <>
                      <Button type="submit" disabled={importing}>
                        นำเข้า
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setShowImportModal(false);
                          setImportFile(null);
                          setImportErrors([]);
                        }}
                      >
                        ปิด
                      </Button>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </ProtectedRoute>
  );
}
