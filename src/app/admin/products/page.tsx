"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Table from "@/components/Table";
import Button from "@/components/Button";
import Input from "@/components/Input";
import ProtectedRoute from "@/components/ProtectedRoute";
import Image from "next/image";
import toast from "react-hot-toast";

interface ProductType {
  id: number;
  name: string;
  emoji?: string;
  isPopular?: boolean;
  isFeatured?: boolean;
}

interface Category {
  id: number;
  name: string;
  emoji?: string;
  typeId: number;
  type: ProductType;
  isPopular?: boolean;
  isFeatured?: boolean;
}

interface Product {
  id: number;
  code: string;
  name: string;
  description?: string;
  price: number;
  memberPrice?: number;
  promotionPrice?: number;
  unit?: string;
  productImage?: string;
  labelImage?: string;
  promotionImage?: string;
  isPopular?: boolean;
  types: Array<{
    type: {
      id: number;
      name: string;
      emoji?: string;
      isPopular?: boolean;
      isFeatured?: boolean;
    };
  }>;
  categories: Array<{
    category: {
      id: number;
      name: string;
      emoji?: string;
      type: {
        id: number;
        name: string;
        emoji?: string;
      };
      isPopular?: boolean;
      isFeatured?: boolean;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

interface ApiResponse {
  success: boolean;
  data: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function Products() {
  const router = useRouter();

  // Data states
  const [products, setProducts] = useState<Product[]>([]);
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string>("");
  const [importPercent, setImportPercent] = useState(0);
  const [sessionId, setSessionId] = useState<string>("");
  const [error, setError] = useState<string>("");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const itemsPerPage = 10;

  // Search & Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null
  );
  const [showInactive, setShowInactive] = useState(false);
  const [showPromotionOnly, setShowPromotionOnly] = useState(false);
  const [showPopularOnly, setShowPopularOnly] = useState(false);
  const [showFeaturedOnly, setShowFeaturedOnly] = useState(false);

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Get auth token
  const getAuthToken = () => {
    return localStorage.getItem("admin_token");
  };

  // Build query parameters
  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set("page", currentPage.toString());
    params.set("limit", itemsPerPage.toString());

    if (debouncedSearchTerm) params.set("search", debouncedSearchTerm);
    if (selectedTypeId) params.set("typeId", selectedTypeId.toString());
    if (selectedCategoryId)
      params.set("categoryId", selectedCategoryId.toString());
    if (showPromotionOnly) params.set("isPromotion", "true");
    if (showPopularOnly) params.set("isPopular", "true");
    if (showFeaturedOnly) params.set("isFeatured", "true");

    // ใช้ isActive แทน showInactive
    params.set("isActive", (!showInactive).toString());

    return params.toString();
  }, [
    currentPage,
    debouncedSearchTerm,
    selectedTypeId,
    selectedCategoryId,
    showPromotionOnly,
    showPopularOnly,
    showFeaturedOnly,
    showInactive,
  ]);

  // Fetch products from API
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        router.push("/admin/login");
        return;
      }

      const queryParams = buildQueryParams();
      const response = await fetch(`/api/products?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result: ApiResponse = await response.json();
        setProducts(result.data);
        setTotalItems(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
        setError("");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to fetch products");
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      setError(error instanceof Error ? error.message : "เกิดข้อผิดพลาด");
      toast.error("ไม่สามารถโหลดข้อมูลสินค้าได้");
    } finally {
      setLoading(false);
    }
  };

  // Fetch product types and categories for filters
  const fetchFilterData = async () => {
    try {
      const token = getAuthToken();

      // Fetch product types
      const typesResponse = await fetch("/api/product-types?all=true", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (typesResponse.ok) {
        const typesResult = await typesResponse.json();
        setProductTypes(typesResult.data || []);
      }

      // Fetch categories
      const categoriesResponse = await fetch("/api/categories?all=true", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (categoriesResponse.ok) {
        const categoriesResult = await categoriesResponse.json();
        setCategories(categoriesResult.data || []);
      }
    } catch (error) {
      console.error("Error fetching filter data:", error);
    }
  };

  // Load data on component mount and filter change
  useEffect(() => {
    fetchProducts();
  }, [buildQueryParams]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedSearchTerm,
    selectedTypeId,
    selectedCategoryId,
    showPromotionOnly,
    showPopularOnly,
    showFeaturedOnly,
    showInactive,
  ]);

  // Fetch filter data on mount
  useEffect(() => {
    fetchFilterData();
  }, []);

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Delete product
  const deleteProduct = async (id: number) => {
    if (!confirm("ต้องการลบสินค้านี้หรือไม่?")) return;

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/products/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        toast.success("ลบสินค้าสำเร็จ");
        fetchProducts();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete product");
      }
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("ไม่สามารถลบสินค้าได้");
    }
  };

  const formatPrice = (price: number) => {
    return price.toLocaleString("th-TH") + " บาท";
  };

  const calculateDiscountPercentage = (
    originalPrice: number,
    promotionPrice: number
  ) => {
    const discount = ((originalPrice - promotionPrice) / originalPrice) * 100;
    return Math.round(discount);
  };

  // Clear filters
  const clearFilters = () => {
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setSelectedTypeId(null);
    setSelectedCategoryId(null);
    setShowInactive(false);
    setShowPromotionOnly(false);
    setShowPopularOnly(false);
    setShowFeaturedOnly(false);
    setCurrentPage(1);
  };

  // Get available categories based on selected type
  const getAvailableCategories = () => {
    if (!selectedTypeId) return categories;
    return categories.filter((category) => category.typeId === selectedTypeId);
  };

  const handleExport = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      // ใช้ query parameters เดียวกับที่ใช้ในการ fetch
      const queryParams = buildQueryParams();
      const response = await fetch(`/api/products/excel/export`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = `products_${new Date().toISOString().split("T")[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success("Export ข้อมูลสำเร็จ");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || "Export failed");
      }
    } catch (error) {
      console.error("Export error:", error);
      toast.error("ไม่สามารถ Export ข้อมูลได้");
    } finally {
      setLoading(false);
    }
  };

  // Progress tracking with Server-Sent Events
  const trackProgress = (sessionId: string) => {
    const token = getAuthToken();
    
    const eventSource = new EventSource(
      `/api/products/excel/import-progress?sessionId=${sessionId}&token=${encodeURIComponent(token || '')}`
    );

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setImportPercent(data.progress);
        setImportProgress(data.message);
        
        if (data.completed) {
          eventSource.close();
          setImporting(false);
          
          if (data.result?.error) {
            toast.error(data.result.error);
          } else if (data.result?.success) {
            const result = data.result;
            const message = `Import สำเร็จ! ประมวลผลทั้งหมด ${result.totalProcessed} รายการ\n` +
                           `• สร้างใหม่: ${result.created} รายการ\n` +
                           `• อัปเดต: ${result.updated} รายการ\n` +
                           `• ข้าม: ${result.skipped} รายการ` +
                           (result.linkedTypes ? `\n• เชื่อมโยงประเภท: ${result.linkedTypes} รายการ` : '') +
                           (result.linkedCategories ? `\n• เชื่อมโยงหมวดหมู่: ${result.linkedCategories} รายการ` : '');
            
            toast.success(message, { duration: 8000 });
            
            if (result.errors && result.errors.length > 0) {
              toast.error(`พบข้อผิดพลาด ${result.errors.length} รายการ ตรวจสอบ Console สำหรับรายละเอียด`);
              console.warn('Import errors:', result.errors);
            }
            
            fetchProducts(); // รีเฟรชข้อมูล
          }
        }
      } catch (error) {
        setImporting(false);
        toast.error('เกิดข้อผิดพลาดในการติดตามความคืบหน้า');
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
      setImporting(false);
      toast.error('เกิดข้อผิดพลาดในการติดตามความคืบหน้า');
    };
  };

  // Enhanced import function with progress tracking
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // ตรวจสอบขนาดไฟล์
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > 50) {
      toast.error("ไฟล์ใหญ่เกินไป กรุณาใช้ไฟล์ที่มีขนาดไม่เกิน 50MB");
      event.target.value = "";
      return;
    }

    // แสดงคำเตือนสำหรับไฟล์ใหญ่
    if (fileSizeMB > 10) {
      const confirmed = window.confirm(
        `ไฟล์มีขนาด ${fileSizeMB.toFixed(1)} MB อาจใช้เวลาในการประมวลผลนานกว่าปกติ\nต้องการดำเนินการต่อหรือไม่?`
      );
      if (!confirmed) {
        event.target.value = "";
        return;
      }
    }

    try {
      setImporting(true);
      setImportProgress("กำลังเตรียมข้อมูล...");
      setImportPercent(0);
      
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      // Generate session ID
      const newSessionId = `import-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
      setSessionId(newSessionId);

      // Start tracking progress
      trackProgress(newSessionId);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("sessionId", newSessionId);

      const response = await fetch("/api/products/excel/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Import failed");
      }
    } catch (error) {
      console.error("Import error:", error);
      toast.error("ไม่สามารถ Import ข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      setImporting(false);
      setImportProgress("");
      setImportPercent(0);
    } finally {
      event.target.value = "";
    }
  };

  // Count active filters
  const activeFiltersCount = [
    searchTerm || debouncedSearchTerm,
    selectedTypeId,
    selectedCategoryId,
    showInactive,
    showPromotionOnly,
    showPopularOnly,
    showFeaturedOnly,
  ].filter(Boolean).length;

  // Transform products data for table
  const tableData = products.map((product) => ({
    id: product.id,
    images: (
      <div className="flex gap-2">
        {product.productImage && (
          <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100">
            <Image
              src={product.productImage}
              alt="Product"
              fill
              className="object-cover"
              onError={(e) => {
                e.currentTarget.src = "/images/placeholder.jpg";
              }}
            />
          </div>
        )}
        {product.labelImage && (
          <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100">
            <Image
              src={product.labelImage}
              alt="Label"
              fill
              className="object-cover"
              onError={(e) => {
                e.currentTarget.src = "/images/placeholder.jpg";
              }}
            />
          </div>
        )}
        {product.promotionImage && (
          <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100">
            <Image
              src={product.promotionImage}
              alt="Promotion"
              fill
              className="object-cover"
              onError={(e) => {
                e.currentTarget.src = "/images/placeholder.jpg";
              }}
            />
          </div>
        )}
      </div>
    ),
    productCode: (
      <code className="bg-gray-100 px-2 py-1 rounded text-sm font-mono">
        {product.code}
      </code>
    ),
    name: (
      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <span className="font-medium text-gray-800">{product.name}</span>
          {product.isPopular && (
            <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full font-medium">
              ✅ ถูกชัวร์ ขายก็รวย ใช้ก็ดี
            </span>
          )}
        </div>
        {product.description && (
          <span className="text-xs text-gray-500 mt-1">
            {product.description}
          </span>
        )}
      </div>
    ),
    category: (
      <div className="flex flex-col gap-2">
        {/* Types */}
        {product.types.map((typeRel) => (
          <div key={typeRel.type.id} className="flex items-center gap-2">
            <span className="text-base">{typeRel.type.emoji || "📂"}</span>
            <span className="text-sm font-medium text-gray-800">
              {typeRel.type.name}
            </span>
            {/* เพิ่ม badge สำหรับ type */}
            <div className="flex gap-1">
              {typeRel.type.isPopular && (
                <span className="text-xs bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded-full">
                  ⭐
                </span>
              )}
              {typeRel.type.isFeatured && (
                <span className="text-xs bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded-full">
                  ✨
                </span>
              )}
            </div>
          </div>
        ))}
        {/* Categories */}
        {product.categories.map((catRel) => (
          <div
            key={catRel.category.id}
            className="flex items-center gap-2 ml-2"
          >
            <span className="text-xs text-gray-400">└</span>
            <span className="text-sm">{catRel.category.emoji || "📁"}</span>
            <span className="text-xs text-gray-600 bg-blue-50 px-2 py-1 rounded-full">
              {catRel.category.name}
            </span>
            {/* เพิ่ม badge สำหรับ category */}
            <div className="flex gap-1">
              {catRel.category.isPopular && (
                <span className="text-xs bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded-full">
                  ⭐
                </span>
              )}
              {catRel.category.isFeatured && (
                <span className="text-xs bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded-full">
                  ✨
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    ),
    price: (
      <div className="flex flex-col">
        {product.promotionPrice ? (
          <>
            <span className="text-sm text-gray-500 line-through">
              {formatPrice(product.price)}
            </span>
            <span className="text-red-600 font-semibold">
              {formatPrice(product.promotionPrice)}
            </span>
            <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full inline-block w-fit mt-1">
              ลด{" "}
              {calculateDiscountPercentage(
                product.price,
                product.promotionPrice
              )}
              %
            </span>
          </>
        ) : (
          <span className="text-gray-800 font-semibold">
            {formatPrice(product.price)}
          </span>
        )}
        {product.memberPrice && (
          <span className="text-xs text-purple-600 bg-purple-50 px-2 py-1 rounded-full mt-1 w-fit">
            สมาชิก: {formatPrice(product.memberPrice)}
          </span>
        )}
        {product.unit && (
          <span className="text-xs text-gray-500 mt-1">/{product.unit}</span>
        )}
      </div>
    ),
    originalData: product,
  }));

  const renderActions = (item: any) => {
    const product = item.originalData;

    return (
      <div className="flex gap-2">
        <button
          className="bg-blue-100 text-blue-600 hover:bg-blue-200 px-3 py-1 rounded-md text-sm font-medium transition-colors duration-200 flex items-center gap-1"
          onClick={() => router.push(`/admin/products/edit/${product.id}`)}
        >
          <span>✏️</span>
          แก้ไข
        </button>
        <button
          className="bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1 rounded-md text-sm font-medium transition-colors duration-200 flex items-center gap-1"
          onClick={() => deleteProduct(product.id)}
        >
          <span>🗑️</span>
          ลบ
        </button>
      </div>
    );
  };

  if (loading && currentPage === 1) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">กำลังโหลดข้อมูลสินค้า...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (error && products.length === 0) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="text-red-500 text-4xl mb-4">❌</div>
            <p className="text-red-600 text-lg font-semibold mb-2">
              เกิดข้อผิดพลาด
            </p>
            <p className="text-gray-600 mb-4">{error}</p>
            <button
              onClick={() => fetchProducts()}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_products">
      <div className="space-y-6 p-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white p-6 rounded-lg shadow-lg">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold">จัดการสินค้า</h1>
              <p className="mt-2 opacity-90">
                จัดการข้อมูลสินค้าและราคา ({totalItems} รายการ)
              </p>
            </div>
            <div className="flex gap-3">
              {/* Export Button */}
              <Button
                onClick={handleExport}
                className="bg-green-600 text-white hover:bg-green-700 font-semibold px-4 py-2 rounded-lg shadow-md transition-colors duration-200 flex items-center gap-2"
                disabled={loading}
              >
                <span>📊</span>
                Export Excel
              </Button>

              {/* Import Button */}
              <div className="relative">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImport}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={loading || importing}
                  title="รองรับไฟล์ .xlsx, .xls ขนาดสูงสุด 50MB"
                />
                <Button
                  className={`font-semibold px-4 py-2 rounded-lg shadow-md transition-colors duration-200 flex items-center gap-2 ${
                    importing 
                      ? 'bg-gray-100 text-gray-500 cursor-not-allowed' 
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  disabled={loading || importing}
                >
                  <span>{importing ? '⏳' : '📤'}</span>
                  {importing ? 'กำลัง Import...' : 'Import Excel'}
                </Button>
              </div>

              <Button
                onClick={() => router.push("/admin/products/create")}
                className="bg-purple-600 text-white hover:bg-purple-700 font-semibold px-6 py-2 rounded-lg shadow-md transition-colors duration-200"
              >
                เพิ่มสินค้าใหม่
              </Button>
            </div>
          </div>
        </div>

        {/* Import Progress Modal */}
        {importing && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-8 max-w-md w-mx-4">
              <div className="text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-4"></div>
                <h3 className="text-xl font-semibold text-gray-800 mb-2">กำลัง Import ข้อมูลสินค้า</h3>
                <p className="text-gray-600 mb-4">{importProgress}</p>
                
                {/* Real-time Progress Bar */}
                <div className="bg-gray-200 rounded-full h-3 mb-2">
                  <div 
                    className="bg-gradient-to-r from-purple-500 to-purple-600 h-3 rounded-full transition-all duration-500 ease-out"
                    style={{width: `${importPercent}%`}}
                  ></div>
                </div>
                <p className="text-sm font-medium text-gray-700 mb-4">{importPercent}% เสร็จสิ้น</p>
                
                <p className="text-sm text-gray-500">
                  กรุณารอสักครู่... อย่าปิดหน้าต่างนี้
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Filter Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <Input
                placeholder="ค้นหาสินค้า (ชื่อ, รหัส, คำอธิบาย)..."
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
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-gray-200">
            {/* Type Filter */}
            <select
              value={selectedTypeId || ""}
              onChange={(e) => {
                const typeId = e.target.value ? parseInt(e.target.value) : null;
                setSelectedTypeId(typeId);
                // Reset category when type changes
                if (selectedCategoryId && typeId) {
                  const category = categories.find(
                    (c) => c.id === selectedCategoryId
                  );
                  if (category && category.typeId !== typeId) {
                    setSelectedCategoryId(null);
                  }
                }
              }}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">ทุกประเภทสินค้า</option>
              {productTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.emoji} {type.name}
                  {type.isPopular && " ⭐"}
                  {type.isFeatured && " ✨"}
                </option>
              ))}
            </select>

            {/* Category Filter */}
            <select
              value={selectedCategoryId || ""}
              onChange={(e) =>
                setSelectedCategoryId(
                  e.target.value ? parseInt(e.target.value) : null
                )
              }
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
              disabled={!selectedTypeId}
            >
              <option value="">ทุกหมวดหมู่</option>
              {getAvailableCategories().map((category) => (
                <option key={category.id} value={category.id}>
                  {category.emoji} {category.name}
                  {category.isPopular && " ⭐"}
                  {category.isFeatured && " ✨"}
                </option>
              ))}
            </select>

            {/* Promotion Filter */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showPromotionOnly}
                onChange={(e) => setShowPromotionOnly(e.target.checked)}
                className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
              />
              <span className="text-sm">🔥 เฉพาะโปรโมชั่น</span>
            </label>

            {/* Popular Filter */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showPopularOnly}
                onChange={(e) => setShowPopularOnly(e.target.checked)}
                className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
              />
              <span className="text-sm">⭐ เฉพาะยอดนิยม</span>
            </label>

            {/* Featured Filter */}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showFeaturedOnly}
                onChange={(e) => setShowFeaturedOnly(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm">✨ เฉพาะแนะนำ</span>
            </label>

            {/* Clear Filters */}
            {activeFiltersCount > 0 && (
              <Button
                onClick={clearFilters}
                className="bg-gray-100 text-gray-600 hover:bg-gray-200 px-3 py-1 text-sm"
              >
                ล้างตัวกรอง ({activeFiltersCount})
              </Button>
            )}
          </div>

          {/* Filter Results Summary */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>
                แสดง{" "}
                <span className="font-semibold text-purple-600">
                  {totalItems}
                </span>{" "}
                รายการ
              </span>
              {activeFiltersCount > 0 && (
                <span className="text-blue-600">
                  🔍 ใช้ฟิลเตอร์ {activeFiltersCount} รายการ
                </span>
              )}
            </div>

            {/* Active Filters Display */}
            {activeFiltersCount > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {(searchTerm || debouncedSearchTerm) && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    ค้นหา: "{searchTerm || debouncedSearchTerm}"
                  </span>
                )}
                {selectedTypeId && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    ประเภท:{" "}
                    {productTypes.find((t) => t.id === selectedTypeId)?.name}
                  </span>
                )}
                {selectedCategoryId && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    หมวดหมู่:{" "}
                    {categories.find((c) => c.id === selectedCategoryId)?.name}
                  </span>
                )}
                {showInactive && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    แสดงรายการไม่ใช้งาน
                  </span>
                )}
                {showPromotionOnly && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    🔥 เฉพาะโปรโมชั่น
                  </span>
                )}
                {showPopularOnly && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                    ⭐ เฉพาะยอดนิยม
                  </span>
                )}
                {showFeaturedOnly && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    ✨ เฉพาะแนะนำ
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>📦</span>
              รายการสินค้า ({totalItems} รายการ)
            </h3>
          </div>

          <Table
            headers={[
              { key: "images", label: "รูปภาพ" },
              { key: "productCode", label: "บาร์โค้ดสินค้า" },
              { key: "name", label: "ชื่อสินค้า" },
              { key: "category", label: "ประเภท/หมวดหมู่", hideOnMobile: true },
              { key: "price", label: "ราคา", hideOnMobile: true },
            ]}
            data={tableData}
            itemsPerPage={itemsPerPage}
            totalItems={totalItems}
            currentPage={currentPage}
            onPageChange={handlePageChange}
            actions={renderActions}
            mobileCard={true}
          />
        </div>
      </div>
    </ProtectedRoute>
  );
}
