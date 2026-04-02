"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import MultiImageUpload from '@/components/partner/MultiImageUpload';
import { PRODUCT_UNITS } from '@/lib/constants';

export default function NewProposalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    barcode: '',
    unit: '',
    price: '',
    promotion: '',
    quantityPerBox: '',
    minOrderQuantity: '',
    imageUrls: [] as string[],
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.name || !formData.unit || !formData.price || !formData.quantityPerBox || !formData.minOrderQuantity) {
      toast.error('กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน');
      return;
    }

    if (formData.imageUrls.length === 0) {
      toast.error('กรุณาอัพโหลดรูปภาพอย่างน้อย 1 รูป');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('partner_token');
      const response = await fetch('/api/partner/proposals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(data.message);
        router.push('/partner/proposals');
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
      }
    } catch (error) {
      console.error('Submit error:', error);
      toast.error('เกิดข้อผิดพลาดในการส่งข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">เสนอสินค้าใหม่</h1>
        <p className="text-gray-600">กรอกข้อมูลสินค้าที่ต้องการเสนอขาย</p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-lg p-8 space-y-6">
        {/* Images */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            รูปภาพสินค้า <span className="text-red-500">*</span>
          </label>
          <MultiImageUpload
            images={formData.imageUrls}
            onChange={(images) => setFormData((prev) => ({ ...prev, imageUrls: images }))}
            maxImages={10}
            required
          />
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">ข้อมูลสินค้า</h2>

          {/* Name */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ชื่อสินค้า <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="กรอกชื่อสินค้า"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              required
            />
          </div>

          {/* Barcode */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              บาร์โค้ด (ถ้ามี)
            </label>
            <input
              type="text"
              name="barcode"
              value={formData.barcode}
              onChange={handleInputChange}
              placeholder="กรอกบาร์โค้ด"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">
              ถ้ามีจะช่วยทำให้สินค้าท่านลงขายได้ไว้ขึ้นมาก
            </p>
          </div>

          {/* Unit */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              หน่วย <span className="text-red-500">*</span>
            </label>
            <select
              name="unit"
              value={formData.unit}
              onChange={handleInputChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              required
            >
              <option value="">-- เลือกหน่วย --</option>
              {PRODUCT_UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>

          {/* Price */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ราคา (บาท) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleInputChange}
              placeholder="0.00"
              step="0.01"
              min="0"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              required
            />
          </div>

          {/* Promotion */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              โปรโมชั่น (ถ้ามี)
            </label>
            <textarea
              name="promotion"
              value={formData.promotion}
              onChange={handleInputChange}
              placeholder="เช่น ซื้อ 2 แถม 1, ลด 20%"
              rows={2}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          {/* Quantity Per Box */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              จำนวนต่อลัง/มัด <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="quantityPerBox"
              value={formData.quantityPerBox}
              onChange={handleInputChange}
              placeholder="เช่น 12"
              min="1"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              required
            />
          </div>

          {/* Min Order Quantity */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ขั้นต่ำในการสั่งซื้อ <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="minOrderQuantity"
              value={formData.minOrderQuantity}
              onChange={handleInputChange}
              placeholder="เช่น 1"
              min="1"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              required
            />
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'กำลังส่งข้อมูล...' : 'ส่งข้อมูลสินค้า'}
          </button>
        </div>
      </form>
    </div>
  );
}
