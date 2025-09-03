"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFileUpload } from "@/hooks/useFileUpload";
import CameraCapture from "@/components/CameraCapture";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

interface Type {
  id: number;
  name: string;
  emoji?: string;
  description?: string;
}

interface Category {
  id: number;
  name: string;
  emoji?: string;
  description?: string;
  typeId: number;
  type: Type;
}

export default function CreateProductPage() {
  const router = useRouter();
  const { uploadImage, uploading } = useFileUpload();

  const [form, setForm] = useState({
    code: "",
    name: "",
    description: "",
    price: "",
    memberPrice: "",
    promotionPrice: "",
    conditionPromotion: "",
    unit: "",
    typeIds: [] as number[],
    categoryIds: [] as number[],
    isPopular: false,
  });

  const [availableTypes, setAvailableTypes] = useState<Type[]>([]);
  const [availableCategories, setAvailableCategories] = useState<Category[]>(
    []
  );
  const [categorySearch, setCategorySearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [images, setImages] = useState<{
    product: File | null;
    label: File | null;
    promotion: File | null;
  }>({
    product: null,
    label: null,
    promotion: null,
  });

  const [showCamera, setShowCamera] = useState(false);
  const [currentImageType, setCurrentImageType] = useState<
    "product" | "label" | "promotion"
  >("product");

  // Get auth token
  const getAuthToken = () => {
    return localStorage.getItem("admin_token");
  };

  // Fetch types and categories
  const fetchTypesAndCategories = async () => {
    try {
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        router.push("/admin/login");
        return;
      }

      // Fetch types - แก้จาก /api/types เป็น /api/product-types
      const typesResponse = await fetch("/api/product-types?all=true", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (typesResponse.ok) {
        const typesResult = await typesResponse.json();
        setAvailableTypes(typesResult.data || []);
      }

      // Fetch categories
      const categoriesResponse = await fetch("/api/categories?all=true", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (categoriesResponse.ok) {
        const categoriesResult = await categoriesResponse.json();
        setAvailableCategories(categoriesResult.data || []);
      }
    } catch (error) {
      console.error("Error fetching types and categories:", error);
      toast.error("ไม่สามารถโหลดข้อมูลประเภทและหมวดหมู่ได้");
    }
  };

  useEffect(() => {
    fetchTypesAndCategories();
  }, []);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setForm((prev) => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const handleTypeChange = (typeId: number) => {
    setForm((prev) => {
      const newTypeIds = prev.typeIds.includes(typeId)
        ? prev.typeIds.filter((id) => id !== typeId)
        : [...prev.typeIds, typeId];

      // ถ้าไม่เลือก type นี้แล้ว ให้ลบ category ที่เกี่ยวข้องออกด้วย
      let newCategoryIds = prev.categoryIds;
      if (!newTypeIds.includes(typeId)) {
        const relatedCategoryIds = availableCategories
          .filter((cat) => cat.typeId === typeId)
          .map((cat) => cat.id);
        newCategoryIds = prev.categoryIds.filter(
          (catId) => !relatedCategoryIds.includes(catId)
        );
      }

      return {
        ...prev,
        typeIds: newTypeIds,
        categoryIds: newCategoryIds,
      };
    });
  };

  const handleCategoryChange = (categoryId: number) => {
    setForm((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(categoryId)
        ? prev.categoryIds.filter((id) => id !== categoryId)
        : [...prev.categoryIds, categoryId],
    }));
  };

  const getAvailableCategories = () => {
    return availableCategories.filter((cat) =>
      form.typeIds.includes(cat.typeId)
    );
  };

  const getFilteredCategories = () => {
    const availableSubcategories = getAvailableCategories();

    if (!categorySearch.trim()) {
      return availableSubcategories;
    }

    return availableSubcategories.filter(
      (category) =>
        category.name
          .toLowerCase()
          .includes(categorySearch.toLowerCase().trim()) ||
        category.type.name
          .toLowerCase()
          .includes(categorySearch.toLowerCase().trim())
    );
  };

  const clearCategorySearch = () => {
    setCategorySearch("");
  };

  const handleImageChange = (name: string, file: File | null) => {
    setImages((prev) => ({ ...prev, [name]: file }));
  };

  const openCameraModal = (imageType: "product" | "label" | "promotion") => {
    setCurrentImageType(imageType);
    setShowCamera(true);
  };

  const handleCameraCapture = (dataUrl: string) => {
    // Convert data URL to File
    fetch(dataUrl)
      .then((res) => res.blob())
      .then((blob) => {
        const file = new File([blob], `${currentImageType}-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        handleImageChange(currentImageType, file);
        setShowCamera(false);
      })
      .catch((error) => {
        console.error("Error converting photo:", error);
        toast.error("ไม่สามารถบันทึกรูปได้");
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.code || !form.name || !form.price) {
      toast.error("กรุณากรอกข้อมูลที่จำเป็น");
      return;
    }

    if (form.typeIds.length === 0) {
      toast.error("กรุณาเลือกประเภทสินค้าอย่างน้อย 1 ประเภท");
      return;
    }

    try {
      setLoading(true);
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        router.push("/admin/login");
        return;
      }

      // Upload images first
      let productImageUrl = "";
      let labelImageUrl = "";
      let promotionImageUrl = "";

      if (images.product) {
        const result = await uploadImage(images.product);
        productImageUrl = result.url;
      }

      if (images.label) {
        const result = await uploadImage(images.label);
        labelImageUrl = result.url;
      }

      if (images.promotion) {
        const result = await uploadImage(images.promotion);
        promotionImageUrl = result.url;
      }

      // Create product
      const productData = {
        code: form.code,
        name: form.name,
        description: form.description || null,
        price: parseFloat(form.price),
        memberPrice: form.memberPrice ? parseFloat(form.memberPrice) : null,
        promotionPrice: form.promotionPrice
          ? parseFloat(form.promotionPrice)
          : null,
        conditionPromotion: form.conditionPromotion || null,
        unit: form.unit || null,
        productImage: productImageUrl || null,
        labelImage: labelImageUrl || null,
        promotionImage: promotionImageUrl || null,
        typeIds: form.typeIds,
        categoryIds: form.categoryIds,
        isPopular: form.isPopular,
      };

      const response = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(productData),
      });

      if (response.ok) {
        const result = await response.json();
        toast.success("สร้างสินค้าสำเร็จ!");
        router.push("/admin/products");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create product");
      }
    } catch (error) {
      console.error("Error creating product:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาดในการสร้างสินค้า"
      );
    } finally {
      setLoading(false);
    }
  };

  const ImageUploadField = ({
    label,
    name,
    icon,
    aspectRatio,
  }: {
    label: string;
    name: "product" | "label" | "promotion";
    icon: string;
    aspectRatio: "1:1" | "16:9";
  }) => {
    const selectedImage = images[name];

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <label className="block mb-3 font-medium text-gray-700 items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="text-xl">{icon}</span>
            {label}
          </span>
          <span className="text-xs text-gray-500">({aspectRatio})</span>
        </label>

        <div className="space-y-3">
          {selectedImage && (
            <div className="relative">
              <img
                src={URL.createObjectURL(selectedImage)}
                alt={`ตัวอย่าง${label}`}
                className={`w-full rounded-lg object-cover border-2 border-green-200 ${
                  aspectRatio === "1:1" ? "aspect-square" : "aspect-video"
                }`}
              />
              <button
                type="button"
                onClick={() => handleImageChange(name, null)}
                className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
              >
                ✕
              </button>
              <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-1 rounded">
                {selectedImage.name} ({Math.round(selectedImage.size / 1024)}KB)
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => openCameraModal(name)}
            className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-3 px-4 rounded-lg hover:from-green-700 hover:to-green-800 flex items-center justify-center gap-2 font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98]"
          >
            📸 {selectedImage ? "ถ่ายใหม่" : "ถ่ายรูป"}
            {aspectRatio === "16:9" ? " (แนวนอน)" : " (สี่เหลี่ยมจัตุรัส)"}
          </button>

          <div className="relative">
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                handleImageChange(name, e.target.files?.[0] || null)
              }
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-400 transition-colors bg-gray-50">
              <svg
                className="mx-auto h-8 w-8 text-gray-400 mb-2"
                stroke="currentColor"
                fill="none"
                viewBox="0 0 48 48"
              >
                <path
                  d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <p className="text-sm text-gray-600">
                {selectedImage ? "เปลี่ยนรูป" : "หรือเลือกจากไฟล์"}
              </p>
            </div>
          </div>

          {selectedImage && (
            <div className="text-sm text-green-600 flex items-center gap-2 bg-green-50 p-2 rounded-lg">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              ✅ รูปภาพพร้อมใช้งาน ({selectedImage.name})
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Camera Modal */}
      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
          aspectRatio={currentImageType === "label" ? "16:9" : "1:1"}
          imageType={currentImageType}
        />
      )}

      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-blue-700 text-white p-6 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          <Button
            onClick={() => router.back()}
            variant="outline"
            size="sm"
            className="bg-white text-gray-700"
          >
            <ArrowLeftIcon className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">เพิ่มสินค้าใหม่</h1>
            <p className="opacity-90">สร้างข้อมูลสินค้าใหม่</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="max-w-lg mx-auto px-4 py-6 space-y-6"
      >
        {/* ข้อมูลพื้นฐาน */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
          <h2 className="font-medium text-gray-800 mb-4 flex items-center gap-2">
            <span className="text-xl">📝</span>
            ข้อมูลสินค้า
          </h2>
          <div className="space-y-4">
            <Input
              type="text"
              name="code"
              placeholder="บาร์โค้ดสินค้า *"
              value={form.code}
              onChange={handleInputChange}
              className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />

            <Input
              type="text"
              name="name"
              placeholder="ชื่อสินค้า *"
              value={form.name}
              onChange={handleInputChange}
              className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />

            <textarea
              name="description"
              placeholder="รายละเอียดสินค้า"
              value={form.description}
              onChange={handleInputChange}
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
            />

            {/* Types */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                ประเภทสินค้า *{" "}
                <span className="text-gray-500">(เลือกได้หลายประเภท)</span>
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-300 rounded-lg p-3">
                {availableTypes.map((type) => (
                  <label
                    key={type.id}
                    className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={form.typeIds.includes(type.id)}
                      onChange={() => handleTypeChange(type.id)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 flex items-center gap-2">
                        <span>{type.emoji || "📂"}</span>
                        {type.name}
                      </div>
                      {type.description && (
                        <div className="text-sm text-gray-500">
                          {type.description}
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>

              {form.typeIds.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.typeIds.map((typeId) => {
                    const type = availableTypes.find((t) => t.id === typeId);
                    return type ? (
                      <span
                        key={typeId}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {type.emoji} {type.name}
                        <button
                          type="button"
                          onClick={() => handleTypeChange(typeId)}
                          className="ml-1 text-blue-600 hover:text-blue-800"
                        >
                          ✕
                        </button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            {/* Categories */}
            {getAvailableCategories().length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  หมวดหมู่ย่อย{" "}
                  <span className="text-gray-500">(เลือกได้หลายหมวดหมู่)</span>
                </label>

                {/* Search Box */}
                <div className="relative mb-3">
                  <input
                    type="text"
                    placeholder="ค้นหาหมวดหมู่..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                  />
                  <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">
                    🔍
                  </div>
                  {categorySearch && (
                    <button
                      type="button"
                      onClick={clearCategorySearch}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Categories List */}
                <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-300 rounded-lg p-3 bg-gray-50">
                  {getFilteredCategories().length > 0 ? (
                    getFilteredCategories().map((category) => (
                      <label
                        key={category.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={form.categoryIds.includes(category.id)}
                          onChange={() => handleCategoryChange(category.id)}
                          className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-800 flex items-center gap-2">
                            <span>{category.emoji || "📁"}</span>
                            {category.name}
                          </div>
                          <div className="text-xs text-gray-500">
                            {category.type.emoji} {category.type.name}
                          </div>
                        </div>
                      </label>
                    ))
                  ) : categorySearch ? (
                    <div className="text-center py-4 text-gray-500">
                      <div className="text-lg mb-2">🔍</div>
                      <div className="text-sm">
                        ไม่พบหมวดหมู่ที่ตรงกับ "{categorySearch}"
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4 text-gray-500">
                      <div className="text-lg mb-2">📂</div>
                      <div className="text-sm">
                        เลือกประเภทสินค้าก่อนเพื่อดูหมวดหมู่ย่อย
                      </div>
                    </div>
                  )}
                </div>

                {/* Selected Categories */}
                {form.categoryIds.length > 0 && (
                  <div className="mt-3">
                    <div className="text-xs text-gray-600 mb-2">
                      หมวดหมู่ที่เลือก ({form.categoryIds.length} รายการ):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {form.categoryIds.map((categoryId) => {
                        const category = getAvailableCategories().find(
                          (c) => c.id === categoryId
                        );
                        return category ? (
                          <span
                            key={categoryId}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"
                          >
                            {category.emoji} {category.name}
                            <button
                              type="button"
                              onClick={() => handleCategoryChange(categoryId)}
                              className="ml-1 text-green-600 hover:text-green-800"
                            >
                              ✕
                            </button>
                          </span>
                        ) : null;
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ถูกชัวร์ ขายก็รวย ใช้ก็ดี */}
            <div className="flex items-center gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <input
                type="checkbox"
                name="isPopular"
                checked={form.isPopular}
                onChange={handleInputChange}
                className="w-5 h-5 text-yellow-600 border-yellow-300 rounded focus:ring-yellow-500"
              />
              <label className="flex items-center gap-2 text-sm font-medium text-yellow-800 cursor-pointer select-none">
                <span className="text-lg">⭐</span>
                ถูกชัวร์ ขายก็รวย ใช้ก็ดี
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                type="number"
                name="price"
                placeholder="ราคาสินค้า *"
                value={form.price}
                onChange={handleInputChange}
                className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                step="0.01"
                min="0"
                required
              />

              <Input
                type="number"
                name="memberPrice"
                placeholder="ราคาสมาชิก"
                value={form.memberPrice}
                onChange={handleInputChange}
                className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                step="0.01"
                min="0"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                type="number"
                name="promotionPrice"
                placeholder="ราคาโปรโมชั่น"
                value={form.promotionPrice}
                onChange={handleInputChange}
                className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                step="0.01"
                min="0"
              />

              <Input
                type="text"
                name="unit"
                placeholder="หน่วย (เช่น ชิ้น, แพ็ค, กล่อง)"
                value={form.unit}
                onChange={handleInputChange}
                className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {form.promotionPrice && (
              <Input
                type="text"
                name="conditionPromotion"
                placeholder="เงื่อนไขการรับราคาโปรโมชั่น (เช่น ซื้อขั้นต่ำ 10 ชิ้น จะได้ราคาโปรโมชั่น)"
                value={form.conditionPromotion}
                onChange={handleInputChange}
                className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            )}
          </div>
        </div>

        {/* อัปโหลดรูปภาพ */}
        <div className="space-y-4">
          <h2 className="font-medium text-gray-800 flex items-center gap-2">
            <span className="text-xl">📸</span>
            รูปภาพสินค้า
          </h2>

          <ImageUploadField
            label="รูปสินค้า"
            name="product"
            icon="🛍️"
            aspectRatio="1:1"
          />
          <ImageUploadField
            label="รูปป้ายสินค้า"
            name="label"
            icon="🏷️"
            aspectRatio="16:9"
          />
          <ImageUploadField
            label="รูปป้ายโปรโมชั่น"
            name="promotion"
            icon="🎯"
            aspectRatio="1:1"
          />
        </div>

        {/* Submit Button */}
        <div className="pt-4">
          <button
            type="submit"
            disabled={loading || uploading}
            className="w-full bg-purple-700 text-white py-4 rounded-xl font-medium shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <span className="flex items-center justify-center gap-2">
              {loading || uploading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  {uploading ? "กำลังอัปโหลดรูปภาพ..." : "กำลังบันทึก..."}
                </>
              ) : (
                <>
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  บันทึกสินค้า
                </>
              )}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
