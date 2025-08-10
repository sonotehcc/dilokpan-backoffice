"use client";

import { useState, useEffect, useCallback } from "react";
import Input from "@/components/Input";
import Button from "@/components/Button";
import Table from "@/components/Table";
import ProtectedRoute from "@/components/ProtectedRoute";
import toast from "react-hot-toast";

interface ProductType {
  id: number;
  name: string;
  description?: string;
  emoji?: string;
  slug: string;
  image?: string;
  isActive: boolean;
  isPopular: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  categories?: Category[];
  _count?: {
    categories: number;
  };
}

interface Category {
  id: number;
  name: string;
  description?: string;
  emoji?: string;
  slug: string;
  image?: string;
  typeId: number;
  isActive: boolean;
  isPopular: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  type?: ProductType;
}

export default function Categories() {
  // Data states
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Table states
  const [view, setView] = useState<"types" | "categories">("types");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Search & Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [filterPopular, setFilterPopular] = useState(false);
  const [filterFeatured, setFilterFeatured] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);

  // Handle reorder from Table component
  const handleReorder = async (reorderedData: any[]) => {
    console.log('handleReorder called with:', reorderedData);
    try {
      // Determine type from current view
      const type = view === "types" ? 'productType' : 'category';
      const endpoint = type === 'productType' ? 'product-types' : 'categories';
      
      console.log('View type:', type, 'Endpoint:', endpoint);
      
      // Re-assign sortOrder starting from 1 for active items
      const activeItems = reorderedData.filter(item => item.original?.isActive);
      console.log('Active items to reorder:', activeItems);
      
      const updatePromises = activeItems.map((item, index) => {
        console.log(`Updating item ${item.original.id} to sortOrder ${index + 1}`);
        return fetch(`/api/${endpoint}/${item.original.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('admin_token')}`
          },
          body: JSON.stringify({
            sortOrder: index + 1
          })
        });
      });

      await Promise.all(updatePromises);
      
      // Refresh data
      if (type === 'productType') {
        await fetchProductTypes();
      } else {
        await fetchCategories();
      }
      
      toast.success('เปลี่ยนตำแหน่งเรียบร้อยแล้ว');
    } catch (error) {
      console.error('Error updating sort order:', error);
      toast.error('เกิดข้อผิดพลาดในการเปลี่ยนตำแหน่ง');
    }
  };

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500); // รอ 500ms หลังจากผู้ใช้หยุดพิมพ์

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Form states
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [typeForm, setTypeForm] = useState({
    id: undefined as number | undefined,
    name: "",
    description: "",
    emoji: "",
    isPopular: false,
    isFeatured: false,
  });

  const [categoryForm, setCategoryForm] = useState({
    id: undefined as number | undefined,
    name: "",
    description: "",
    emoji: "",
    typeId: 0,
    isPopular: false,
    isFeatured: false,
  });

  // Popular emojis
  const popularEmojis = [
    "📱",
    "💻",
    "🎮",
    "📺",
    "⌚",
    "🎧", // เทคโนโลยี
    "👕",
    "👔",
    "👗",
    "👠",
    "👜",
    "🧢", // แฟชั่น
    "💍",
    "💎",
    "👑",
    "🎀",
    "💄",
    "✨", // เครื่องประดับ
    "🏠",
    "🛏️",
    "🪑",
    "🛋️",
    "🪴",
    "🕯️", // ของใช้ในบ้าน
    "🍕",
    "🍔",
    "🍜",
    "🍱",
    "🍰",
    "☕", // อาหาร
    "🚗",
    "🏋️",
    "📚",
    "🎨",
    "🎵",
    "⚽", // อื่นๆ
    "🌟",
    "💝",
    "🎉",
    "🔥",
    "💯",
    "🆕", // พิเศษ
  ];

  // Build query parameters
  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set("page", currentPage.toString());
    params.set("limit", itemsPerPage.toString());

    if (debouncedSearchTerm) params.set("search", debouncedSearchTerm);
    if (showInactive) params.set("includeInactive", "true");
    if (filterPopular) params.set("isPopular", "true");
    if (filterFeatured) params.set("isFeatured", "true");
    if (selectedTypeId && view === "categories")
      params.set("typeId", selectedTypeId.toString());

    return params.toString();
  }, [
    currentPage,
    debouncedSearchTerm,
    showInactive,
    filterPopular,
    filterFeatured,
    selectedTypeId,
    view,
  ]);

  // Fetch product types
  const fetchProductTypes = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("admin_token");
      const queryParams = buildQueryParams();

      const response = await fetch(`/api/product-types?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setProductTypes(result.data);
        setTotalItems(result.total || result.data.length);
      } else {
        throw new Error("Failed to fetch data");
      }
    } catch (error) {
      console.error("Error fetching product types:", error);
      toast.error("ไม่สามารถโหลดข้อมูลประเภทสินค้าได้");
    } finally {
      setLoading(false);
    }
  };

  // Fetch categories
  const fetchCategories = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("admin_token");
      const queryParams = buildQueryParams();

      const response = await fetch(`/api/categories?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setCategories(result.data);
        setTotalItems(result.total || result.data.length);
      } else {
        throw new Error("Failed to fetch data");
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast.error("ไม่สามารถโหลดข้อมูลหมวดหมู่ได้");
    } finally {
      setLoading(false);
    }
  };

  // Fetch all product types for dropdown
  const fetchAllProductTypes = async () => {
    try {
      const token = localStorage.getItem("admin_token");
      const response = await fetch("/api/product-types?includeInactive=true", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        // Store all types for dropdown usage
        if (view === "categories") {
          setProductTypes(result.data);
        }
      }
    } catch (error) {
      console.error("Error fetching all product types:", error);
    }
  };

  // Fetch data based on current view
  useEffect(() => {
    if (view === "types") {
      fetchProductTypes();
    } else {
      fetchCategories();
      fetchAllProductTypes();
    }
  }, [
    view,
    currentPage,
    debouncedSearchTerm,
    showInactive,
    filterPopular,
    filterFeatured,
    selectedTypeId,
    itemsPerPage,
  ]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    view,
    debouncedSearchTerm,
    showInactive,
    filterPopular,
    filterFeatured,
    selectedTypeId,
    itemsPerPage,
  ]);

  // Table headers
  const typeHeaders = [
    { key: "sort_order", label: "ลำดับ", hideOnMobile: false },
    { key: "emoji", label: "ไอคอน", hideOnMobile: false },
    { key: "name", label: "ชื่อประเภท", hideOnMobile: false },
    { key: "description", label: "รายละเอียด", hideOnMobile: true },
    { key: "status", label: "สถานะ", hideOnMobile: false },
    { key: "badges", label: "ป้ายกำกับ", hideOnMobile: true },
    { key: "categories_count", label: "จำนวนหมวดหมู่", hideOnMobile: true },
    { key: "created_date", label: "วันที่สร้าง", hideOnMobile: true },
  ];

  const categoryHeaders = [
    { key: "sort_order", label: "ลำดับ", hideOnMobile: false },
    { key: "emoji", label: "ไอคอน", hideOnMobile: false },
    { key: "name", label: "ชื่อหมวดหมู่", hideOnMobile: false },
    { key: "type_name", label: "ประเภทสินค้า", hideOnMobile: true },
    { key: "description", label: "รายละเอียด", hideOnMobile: true },
    { key: "status", label: "สถานะ", hideOnMobile: false },
    { key: "badges", label: "ป้ายกำกับ", hideOnMobile: true },
    { key: "created_date", label: "วันที่สร้าง", hideOnMobile: true },
  ];

  // Prepare table data
  const prepareTypeData = (types: ProductType[]) => {
    return types.map((type) => {

      return {
        id: type.id,
        original: type, // Add original data for drag and drop
        sort_order: type.sortOrder,
        emoji: type.emoji || "📦",
        name: type.name,
        description: type.description || "-",
        status: (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              type.isActive
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {type.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
          </span>
        ),
        badges: (
          <div className="flex gap-1">
            {type.isPopular && (
              <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs">
                🔥 ยอดนิยม
              </span>
            )}
            {type.isFeatured && (
              <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs">
                ⭐ แนะนำ
              </span>
            )}
          </div>
        ),
        categories_count: type._count?.categories || 0,
        created_date: new Date(type.createdAt).toLocaleDateString("th-TH"),
      };
    });
  };

  const prepareCategoryData = (categories: Category[]) => {
    return categories.map((category) => {

      return {
        id: category.id,
        original: category, // Add original data for drag and drop
        sort_order: category.sortOrder,
        emoji: category.emoji || "📁",
        name: category.name,
        type_name: category.type?.name || "-",
        description: category.description || "-",
        status: (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              category.isActive
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {category.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
          </span>
        ),
        badges: (
          <div className="flex gap-1">
            {category.isPopular && (
              <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs">
                🔥 ยอดนิยม
              </span>
            )}
            {category.isFeatured && (
              <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs">
                ⭐ แนะนำ
              </span>
            )}
          </div>
        ),
        created_date: new Date(category.createdAt).toLocaleDateString("th-TH"),
      };
    });
  };

  // Table actions
  const renderActions = (item: any) => {
    const isType = view === "types";
    const data = item.original;

    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() =>
            isType ? handleEditType(data) : handleEditCategory(data)
          }
          className="px-3 py-1 bg-blue-100 text-blue-600 rounded-md hover:bg-blue-200 transition-colors"
          title="แก้ไข"
        >
          ✏️
          <span className="hidden sm:inline">แก้ไข</span>
        </button>

        <button
          onClick={() =>
            isType
              ? handleSoftDeleteType(data.id)
              : handleSoftDeleteCategory(data.id)
          }
          className={`px-3 py-1 rounded-md transition-colors ${
            data.isActive
              ? "bg-red-100 text-red-600 hover:bg-red-200"
              : "bg-green-100 text-green-600 hover:bg-green-200"
          }`}
          title={data.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
        >
          {data.isActive ? "🗑️" : "♻️"}
          <span className="hidden sm:inline">ลบ</span>
        </button>
      </div>
    );
  };

  // Form functions
  const resetForms = () => {
    setTypeForm({
      id: undefined,
      name: "",
      description: "",
      emoji: "",
      isPopular: false,
      isFeatured: false,
    });
    setCategoryForm({
      id: undefined,
      name: "",
      description: "",
      emoji: "",
      typeId: 0,
      isPopular: false,
      isFeatured: false,
    });
    setEditMode(false);
    setShowTypeForm(false);
    setShowCategoryForm(false);
  };

  const handleAddType = () => {
    resetForms();
    setShowTypeForm(true);
  };

  const handleAddCategory = () => {
    resetForms();
    setShowCategoryForm(true);
  };

  const handleEditType = (type: ProductType) => {
    setTypeForm({
      id: type.id,
      name: type.name,
      description: type.description || "",
      emoji: type.emoji || "",
      isPopular: type.isPopular,
      isFeatured: type.isFeatured,
    });
    setEditMode(true);
    setShowTypeForm(true);
  };

  const handleEditCategory = (category: Category) => {
    setCategoryForm({
      id: category.id,
      name: category.name,
      description: category.description || "",
      emoji: category.emoji || "",
      typeId: category.typeId,
      isPopular: category.isPopular,
      isFeatured: category.isFeatured,
    });
    setEditMode(true);
    setShowCategoryForm(true);
  };

  // CRUD operations
  const handleSubmitType = async () => {
    try {
      const token = localStorage.getItem("admin_token");
      const url = editMode
        ? `/api/product-types/${typeForm.id}`
        : "/api/product-types";
      const method = editMode ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(typeForm),
      });

      if (response.ok) {
        toast.success(
          editMode ? "อัปเดตประเภทสินค้าสำเร็จ!" : "เพิ่มประเภทสินค้าสำเร็จ!"
        );
        fetchProductTypes();
        resetForms();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
      }
    } catch (error) {
      console.error("Error saving product type:", error);
      toast.error("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  };

  const handleSubmitCategory = async () => {
    try {
      const token = localStorage.getItem("admin_token");
      const url = editMode
        ? `/api/categories/${categoryForm.id}`
        : "/api/categories";
      const method = editMode ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(categoryForm),
      });

      if (response.ok) {
        toast.success(
          editMode ? "อัปเดตหมวดหมู่สำเร็จ!" : "เพิ่มหมวดหมู่สำเร็จ!"
        );
        fetchCategories();
        resetForms();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
      }
    } catch (error) {
      console.error("Error saving category:", error);
      toast.error("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
  };

  // Soft delete functions
  const handleSoftDeleteType = async (typeId: number) => {
    const type = productTypes.find((t) => t.id === typeId);
    if (!type) return;

    const action = type.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน";

    // แสดง toast ยืนยัน
    toast(
      (t) => (
        <div className="flex flex-col gap-3">
          <span>ต้องการลบประเภทสินค้า "{type.name}" หรือไม่?</span>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  const token = localStorage.getItem("admin_token");
                  const response = await fetch(`/api/product-types/${typeId}`, {
                    method: "PATCH",
                    headers: {
                      Authorization: `Bearer ${token}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ isActive: !type.isActive }),
                  });

                  if (response.ok) {
                    toast.success(`${action}ประเภทสินค้าสำเร็จ!`);
                    fetchProductTypes();
                  } else {
                    throw new Error("Failed to update product type status");
                  }
                } catch (error) {
                  console.error("Error updating product type status:", error);
                  toast.error(`เกิดข้อผิดพลาดในการ${action}ประเภทสินค้า`);
                }
              }}
              className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
            >
              ยืนยัน
            </button>
            <button
              onClick={() => toast.dismiss(t.id)}
              className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ),
      {
        duration: 10000,
      }
    );
  };

  const handleSoftDeleteCategory = async (categoryId: number) => {
    const category = categories.find((c) => c.id === categoryId);
    if (!category) return;

    const action = category.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน";

    // แสดง toast ยืนยัน
    toast(
      (t) => (
        <div className="flex flex-col gap-3">
          <span>ต้องการลบหมวดหมู่ "{category.name}" หรือไม่?</span>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  const token = localStorage.getItem("admin_token");
                  const response = await fetch(
                    `/api/categories/${categoryId}`,
                    {
                      method: "PATCH",
                      headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({ isActive: !category.isActive }),
                    }
                  );

                  if (response.ok) {
                    toast.success(`${action}หมวดหมู่สำเร็จ!`);
                    fetchCategories();
                  } else {
                    throw new Error("Failed to update category status");
                  }
                } catch (error) {
                  console.error("Error updating category status:", error);
                  toast.error(`เกิดข้อผิดพลาดในการ${action}หมวดหมู่`);
                }
              }}
              className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
            >
              ยืนยัน
            </button>
            <button
              onClick={() => toast.dismiss(t.id)}
              className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ),
      {
        duration: 10000,
      }
    );
  };








  // Reset sort order for active items
  const resetSortOrder = async (type: 'productType' | 'category') => {
    try {
      const items = type === 'productType' ? productTypes : categories;
      const activeItems = items.filter(item => item.isActive);
      
      // Sort by current sortOrder and assign new consecutive numbers
      activeItems.sort((a, b) => a.sortOrder - b.sortOrder);
      
      const updatePromises = activeItems.map((item, index) =>
        fetch(`/api/${type === 'productType' ? 'product-types' : 'categories'}/${item.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('admin_token')}`
          },
          body: JSON.stringify({
            sortOrder: index + 1
          })
        })
      );

      await Promise.all(updatePromises);
      
      // Refresh data
      if (type === 'productType') {
        await fetchProductTypes();
      } else {
        await fetchCategories();
      }
      
      toast.success(`จัดเรียงลำดับ${type === 'productType' ? 'ประเภทสินค้า' : 'หมวดหมู่'}ใหม่เรียบร้อยแล้ว`);
    } catch (error) {
      console.error('Error resetting sort order:', error);
      toast.error('เกิดข้อผิดพลาดในการจัดเรียงลำดับใหม่');
    }
  };

  // Clear filters
  const clearFilters = () => {
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setShowInactive(false);
    setFilterPopular(false);
    setFilterFeatured(false);
    setSelectedTypeId(null);
    setCurrentPage(1);
  };

  if (loading && currentPage === 1) {
    return (
      <ProtectedRoute permission="manage_categories">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">กำลังโหลดข้อมูล...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_categories">
      <div className="space-y-6 p-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white p-6 rounded-lg shadow-lg">
          <h1 className="text-3xl font-bold">จัดการประเภทและหมวดหมู่สินค้า</h1>
          <p className="mt-2 opacity-90">
            บริหารจัดการประเภทสินค้าและหมวดหมู่สินค้าแบบตาราง
          </p>
        </div>

        {/* View Toggle & Controls */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* View Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setView("types")}
                className={`px-4 py-2 rounded-md font-medium transition-colors ${
                  view === "types"
                    ? "bg-white text-purple-600 shadow-sm"
                    : "text-gray-600 hover:text-purple-600"
                }`}
              >
                🏷️ ประเภทสินค้า
              </button>
              <button
                onClick={() => setView("categories")}
                className={`px-4 py-2 rounded-md font-medium transition-colors ${
                  view === "categories"
                    ? "bg-white text-purple-600 shadow-sm"
                    : "text-gray-600 hover:text-purple-600"
                }`}
              >
                📁 หมวดหมู่สินค้า
              </button>
            </div>

            {/* Search */}
            <div className="flex-1 relative">
              <Input
                placeholder={`ค้นหา${
                  view === "types" ? "ประเภทสินค้า" : "หมวดหมู่สินค้า"
                }...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
              {searchTerm !== debouncedSearchTerm && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                </div>
              )}
            </div>

            {/* Per Page Selector */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600 whitespace-nowrap">แสดง:</label>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(parseInt(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-sm text-gray-600 whitespace-nowrap">รายการ</span>
            </div>

            {/* Add Button */}
            <Button
              onClick={view === "types" ? handleAddType : handleAddCategory}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 whitespace-nowrap"
            >
              <span className="mr-2">{view === "types" ? "🏷️" : "📁"}</span>
              เพิ่ม{view === "types" ? "ประเภทสินค้า" : "หมวดหมู่"}
            </Button>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-gray-200">
            {/* Type Filter for Categories */}
            {view === "categories" && (
              <select
                value={selectedTypeId || ""}
                onChange={(e) =>
                  setSelectedTypeId(
                    e.target.value ? parseInt(e.target.value) : null
                  )
                }
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">ทุกประเภทสินค้า</option>
                {productTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.emoji} {type.name}
                  </option>
                ))}
              </select>
            )}

            {/* Status Filter */}
            {/* <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
              />
              <span className="text-sm">แสดงรายการที่ปิดใช้งาน</span>
            </label> */}

            {/* Popular Filter */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={filterPopular}
                onChange={(e) => setFilterPopular(e.target.checked)}
                className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
              />
              <span className="text-sm">🔥 เฉพาะยอดนิยม</span>
            </label>

            {/* Featured Filter */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={filterFeatured}
                onChange={(e) => setFilterFeatured(e.target.checked)}
                className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
              />
              <span className="text-sm">⭐ เฉพาะแนะนำ</span>
            </label>

            {/* Reset Sort Order */}
            <Button
              onClick={() => resetSortOrder(view === "types" ? 'productType' : 'category')}
              className="bg-yellow-100 text-yellow-700 hover:bg-yellow-200 px-3 py-1 text-sm"
            >
              📊 จัดเรียงใหม่
            </Button>

            {/* Clear Filters */}
            {(searchTerm ||
              debouncedSearchTerm ||
              showInactive ||
              filterPopular ||
              filterFeatured ||
              selectedTypeId) && (
              <Button
                onClick={clearFilters}
                className="bg-gray-100 text-gray-600 hover:bg-gray-200 px-3 py-1 text-sm"
              >
                ล้างตัวกรอง
              </Button>
            )}
          </div>
        </div>

        {/* Table */}
        <Table
          headers={view === "types" ? typeHeaders : categoryHeaders}
          data={
            view === "types"
              ? prepareTypeData(productTypes)
              : prepareCategoryData(categories)
          }
          actions={renderActions}
          totalItems={totalItems}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          itemsPerPage={itemsPerPage}
          mobileCard={true}
          enableDragDrop={true}
          dragHandle={true}
          onReorder={handleReorder}
        />

        {/* Type Form Modal */}
        {showTypeForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-semibold mb-4">
                {editMode ? "แก้ไขประเภทสินค้า" : "เพิ่มประเภทสินค้าใหม่"}
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ชื่อประเภทสินค้า <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={typeForm.name}
                    onChange={(e) =>
                      setTypeForm({ ...typeForm, name: e.target.value })
                    }
                    placeholder="กรอกชื่อประเภทสินค้า"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    รายละเอียด
                  </label>
                  <textarea
                    value={typeForm.description}
                    onChange={(e) =>
                      setTypeForm({ ...typeForm, description: e.target.value })
                    }
                    placeholder="กรอกรายละเอียดประเภทสินค้า"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    rows={3}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ไอคอน Emoji
                  </label>
                  <div className="flex gap-2 mb-2">
                    <Input
                      value={typeForm.emoji}
                      onChange={(e) =>
                        setTypeForm({ ...typeForm, emoji: e.target.value })
                      }
                      placeholder="เลือกหรือพิมพ์ emoji"
                      className="flex-1"
                      maxLength={2}
                    />
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {popularEmojis.slice(0, 16).map((emoji, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setTypeForm({ ...typeForm, emoji })}
                        className="w-8 h-8 flex items-center justify-center text-lg hover:bg-purple-50 rounded transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={typeForm.isPopular}
                      onChange={(e) =>
                        setTypeForm({
                          ...typeForm,
                          isPopular: e.target.checked,
                        })
                      }
                      className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                    />
                    <span className="text-sm">🔥 ประเภทยอดนิยม</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={typeForm.isFeatured}
                      onChange={(e) =>
                        setTypeForm({
                          ...typeForm,
                          isFeatured: e.target.checked,
                        })
                      }
                      className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
                    />
                    <span className="text-sm">⭐ ประเภทแนะนำ</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button
                  onClick={handleSubmitType}
                  className="bg-purple-600 hover:bg-purple-700 text-white flex-1"
                >
                  {editMode ? "บันทึกการแก้ไข" : "เพิ่มประเภทสินค้า"}
                </Button>
                <Button
                  onClick={resetForms}
                  className="bg-gray-400 hover:bg-gray-500 text-white flex-1"
                >
                  ยกเลิก
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Category Form Modal */}
        {showCategoryForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-semibold mb-4">
                {editMode ? "แก้ไขหมวดหมู่สินค้า" : "เพิ่มหมวดหมู่สินค้าใหม่"}
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ประเภทสินค้า
                  </label>
                  <select
                    value={categoryForm.typeId}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        typeId: parseInt(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    disabled={editMode}
                  >
                    <option value={0}>เลือกประเภทสินค้า</option>
                    {productTypes
                      .filter((type) => type.isActive)
                      .map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.emoji} {type.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ชื่อหมวดหมู่สินค้า <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={categoryForm.name}
                    onChange={(e) =>
                      setCategoryForm({ ...categoryForm, name: e.target.value })
                    }
                    placeholder="กรอกชื่อหมวดหมู่สินค้า"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    รายละเอียด
                  </label>
                  <textarea
                    value={categoryForm.description}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="กรอกรายละเอียดหมวดหมู่สินค้า"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    rows={3}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ไอคอน Emoji
                  </label>
                  <div className="flex gap-2 mb-2">
                    <Input
                      value={categoryForm.emoji}
                      onChange={(e) =>
                        setCategoryForm({
                          ...categoryForm,
                          emoji: e.target.value,
                        })
                      }
                      placeholder="เลือกหรือพิมพ์ emoji"
                      className="flex-1"
                      maxLength={2}
                    />
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {popularEmojis.slice(16, 32).map((emoji, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() =>
                          setCategoryForm({ ...categoryForm, emoji })
                        }
                        className="w-8 h-8 flex items-center justify-center text-lg hover:bg-blue-50 rounded transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={categoryForm.isPopular}
                      onChange={(e) =>
                        setCategoryForm({
                          ...categoryForm,
                          isPopular: e.target.checked,
                        })
                      }
                      className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                    />
                    <span className="text-sm">🔥 หมวดหมู่ยอดนิยม</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={categoryForm.isFeatured}
                      onChange={(e) =>
                        setCategoryForm({
                          ...categoryForm,
                          isFeatured: e.target.checked,
                        })
                      }
                      className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
                    />
                    <span className="text-sm">⭐ หมวดหมู่แนะนำ</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button
                  onClick={handleSubmitCategory}
                  className="bg-blue-600 hover:bg-blue-700 text-white flex-1"
                >
                  {editMode ? "บันทึกการแก้ไข" : "เพิ่มหมวดหมู่"}
                </Button>
                <Button
                  onClick={resetForms}
                  className="bg-gray-400 hover:bg-gray-500 text-white flex-1"
                >
                  ยกเลิก
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
