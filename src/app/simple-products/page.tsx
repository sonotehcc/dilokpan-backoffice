"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import Input from "@/components/Input";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

interface SimpleProduct {
  id: number;
  code: string;
  name: string;
  unit: string;
  price: number | null;
  memberPrice: number | null;
}

// Separate component that uses useSearchParams
function ProductSearchContent() {
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null
  );
  const itemsPerPage = 20;

  const searchParams = useSearchParams();

  // Format price helper
  const formatPrice = useCallback((price: number | null) => {
    if (price === null || price === undefined) return '-';
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price);
  }, []);

  useEffect(() => {
    const query = searchParams.get("q");
    if (query) {
      setSearchTerm(query);
      performSearch(query, 1);
    }
  }, [searchParams]);

  // Copy to clipboard function
  const copyToClipboard = useCallback(async (text: string, label: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for older browsers or non-HTTPS
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        document.execCommand("copy");
        textArea.remove();
      }

      toast.success(`📋 คัดลอก${label}เรียบร้อย`, {
        duration: 2000,
        position: "bottom-center",
        style: {
          background: "#10B981",
          color: "white",
          fontWeight: "500",
        },
      });
    } catch (error) {
      console.error("Failed to copy:", error);
      toast.error("ไม่สามารถคัดลอกได้", {
        duration: 2000,
        position: "bottom-center",
      });
    }
  }, []);

  // Perform search
  const performSearch = useCallback(
    async (search: string, page: number = currentPage) => {
      if (!search.trim()) {
        setProducts([]);
        setTotalItems(0);
        setHasSearched(false);
        return;
      }

      try {
        setLoading(true);
        setHasSearched(true);

        const queryParams = new URLSearchParams({
          search: search.trim(),
          page: page.toString(),
          limit: itemsPerPage.toString(),
        });

        const response = await fetch(`/api/simple-products?${queryParams}`);

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            setProducts(result.data);
            setTotalItems(result.pagination.total);
            setCurrentPage(page);
          } else {
            throw new Error(result.error || "Search failed");
          }
        } else {
          console.error("Search failed");
          setProducts([]);
          setTotalItems(0);
        }
      } catch (error) {
        console.error("Search error:", error);
        setProducts([]);
        setTotalItems(0);
        toast.error("เกิดข้อผิดพลาดในการค้นหา", {
          duration: 3000,
          position: "bottom-center",
        });
      } finally {
        setLoading(false);
      }
    },
    [currentPage]
  );

  // Handle real-time search (debounced)
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);

    // Clear previous timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Set new timeout for auto-search
    if (value.trim()) {
      const timeout = setTimeout(() => {
        performSearch(value, 1);
      }, 500); // 500ms delay
      setSearchTimeout(timeout);
    } else {
      setProducts([]);
      setTotalItems(0);
      setHasSearched(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    performSearch(searchTerm, 1);
  };

  const handlePageChange = (page: number) => {
    performSearch(searchTerm, page);
    // Scroll to top on mobile
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <div className="container mx-auto px-3 py-4 md:px-4 md:py-8">
        {/* Header - Optimized for mobile */}
        <div className="text-center mb-6 md:mb-8">
          <h1 className="text-2xl md:text-4xl font-bold text-gray-800 mb-2 md:mb-4">
            🔍 ค้นหาสินค้า
          </h1>
          <p className="text-gray-600 text-sm md:text-lg">
            ค้นหาสินค้าด้วยบาร์โค้ดหรือชื่อสินค้า
          </p>
        </div>

        {/* Search Form - Mobile First */}
        <div className="max-w-2xl mx-auto mb-6 md:mb-8">
          <form onSubmit={handleSearch} className="relative">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-400 text-lg">🔍</span>
              </div>
              <Input
                type="text"
                placeholder="ป้อนบาร์โค้ดหรือชื่อสินค้า..."
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full text-base md:text-lg py-3 md:py-4 pl-12 pr-20 rounded-xl border-2 border-purple-200 focus:border-purple-500 focus:ring-purple-500"
                autoFocus
              />
            </div>
          </form>

          {/* Search Tips for Mobile */}
          <div className="mt-3 text-xs md:text-sm text-gray-500 text-center">
            💡 พิมพ์แล้วรอ 0.5 วินาที ระบบจะค้นหาอัตโนมัติ
          </div>
        </div>

        {/* Results */}
        {hasSearched && (
          <>
            {/* Results Header - Mobile Optimized */}
            <div className="max-w-6xl mx-auto mb-4 md:mb-6">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 md:p-4">
                <h2 className="text-lg md:text-xl font-semibold text-gray-800">
                  {loading
                    ? "🔄 กำลังค้นหา..."
                    : `📊 ผลการค้นหา: ${totalItems.toLocaleString()} รายการ`}
                </h2>
                {searchTerm && (
                  <p className="text-gray-600 mt-1 text-sm md:text-base">
                    คำค้นหา: "{searchTerm}"
                  </p>
                )}
              </div>
            </div>

            {/* Loading */}
            {loading && (
              <div className="flex justify-center items-center py-8 md:py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 md:h-16 md:w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-3 md:mb-4"></div>
                  <div className="text-gray-600 text-base md:text-lg font-medium">
                    กำลังค้นหา...
                  </div>
                </div>
              </div>
            )}

            {/* Results Grid - Mobile First Design */}
            {!loading && products.length > 0 && (
              <div className="max-w-6xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6 md:mb-8">
                  {products.map((product) => (
                    <div
                      key={product.id}
                      className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 md:p-6 hover:shadow-md transition-shadow duration-200"
                    >
                      <div className="space-y-3">
                        {/* Code Section with Copy Button */}
                        <div>
                          <div className="text-xs md:text-sm text-gray-500 mb-2">
                            บาร์โค้ด
                          </div>
                          <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                            <div className="font-mono text-base md:text-lg font-semibold text-purple-600 flex-1 break-all">
                              {product.code}
                            </div>
                            <button
                              onClick={() =>
                                copyToClipboard(product.code, "บาร์โค้ด")
                              }
                              className="ml-2 bg-purple-100 hover:bg-purple-200 text-purple-700 p-2 rounded-lg transition-colors duration-200 flex-shrink-0"
                              title="คัดลอกบาร์โค้ด"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Name Section with Copy Button */}
                        <div>
                          <div className="text-xs md:text-sm text-gray-500 mb-2">
                            ชื่อสินค้า
                          </div>
                          <div className="flex items-start justify-between bg-gray-50 rounded-lg p-3">
                            <div className="text-base md:text-lg font-medium text-gray-800 flex-1 leading-relaxed">
                              {product.name}
                            </div>
                            <button
                              onClick={() =>
                                copyToClipboard(product.name, "ชื่อสินค้า")
                              }
                              className="ml-2 bg-green-100 hover:bg-green-200 text-green-700 p-2 rounded-lg transition-colors duration-200 flex-shrink-0"
                              title="คัดลอกชื่อสินค้า"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Unit Section */}
                        <div>
                          <div className="text-xs md:text-sm text-gray-500 mb-2">
                            หน่วย
                          </div>
                          <div className="inline-block bg-blue-100 text-blue-800 px-3 py-2 rounded-full text-sm md:text-base font-medium">
                            📦 {product.unit}
                          </div>
                        </div>

                        {/* Price Sections */}
                        <div className="grid grid-cols-2 gap-3">
                          {/* Regular Price */}
                          <div>
                            <div className="text-xs md:text-sm text-gray-500 mb-2">
                              ราคาปกติ
                            </div>
                            <div className="bg-orange-50 text-orange-800 px-3 py-2 rounded-lg text-sm md:text-base font-semibold text-center">
                              💰 {formatPrice(product.price)}
                            </div>
                          </div>

                          {/* Member Price */}
                          <div>
                            <div className="text-xs md:text-sm text-gray-500 mb-2">
                              ราคาสมาชิก
                            </div>
                            <div className="bg-green-50 text-green-800 px-3 py-2 rounded-lg text-sm md:text-base font-semibold text-center">
                              🎫 {formatPrice(product.memberPrice)}
                            </div>
                          </div>
                        </div>

                        {/* Quick Copy All Button for Mobile */}
                        <div className="pt-2 border-t border-gray-100">
                          <button
                            onClick={() =>
                              copyToClipboard(
                                `บาร์โค้ด: ${product.code}\nชื่อ: ${product.name}\nหน่วย: ${product.unit}\nราคาปกติ: ${formatPrice(product.price)}\nราคาสมาชิก: ${formatPrice(product.memberPrice)}`,
                                "ข้อมูลทั้งหมด"
                              )
                            }
                            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white py-2 px-4 rounded-lg font-medium transition-all duration-200 text-sm md:text-base"
                          >
                            📋 คัดลอกทั้งหมด
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination - Mobile Optimized */}
                {totalItems > itemsPerPage && (
                  <div className="flex justify-center pb-4">
                    <div className="flex items-center space-x-1 md:space-x-2 bg-white rounded-lg shadow-sm border border-gray-200 p-2 md:p-4">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage <= 1}
                        className="px-2 md:px-4 py-2 text-gray-600 hover:text-purple-600 disabled:text-gray-400 disabled:cursor-not-allowed text-sm md:text-base"
                      >
                        ← ก่อน
                      </button>

                      <span className="px-2 md:px-4 py-2 text-gray-600 text-sm md:text-base">
                        {currentPage}/{Math.ceil(totalItems / itemsPerPage)}
                      </span>

                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={
                          currentPage >= Math.ceil(totalItems / itemsPerPage)
                        }
                        className="px-2 md:px-4 py-2 text-gray-600 hover:text-purple-600 disabled:text-gray-400 disabled:cursor-not-allowed text-sm md:text-base"
                      >
                        ถัดไป →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* No Results - Mobile Optimized */}
            {!loading && hasSearched && products.length === 0 && (
              <div className="max-w-2xl mx-auto text-center py-8 md:py-12">
                <div className="text-4xl md:text-6xl mb-3 md:mb-4">🔍</div>
                <h3 className="text-lg md:text-xl font-semibold text-gray-800 mb-2">
                  ไม่พบสินค้าที่ค้นหา
                </h3>
                <p className="text-gray-600 text-sm md:text-base">
                  ลองค้นหาด้วยคำอื่น หรือตรวจสอบการสะกดคำ
                </p>
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setProducts([]);
                    setTotalItems(0);
                    setHasSearched(false);
                  }}
                  className="mt-4 bg-purple-100 hover:bg-purple-200 text-purple-700 px-4 py-2 rounded-lg transition-colors duration-200"
                >
                  🔄 เริ่มค้นหาใหม่
                </button>
              </div>
            )}
          </>
        )}

        {/* Initial State - Mobile Optimized */}
        {!hasSearched && (
          <div className="max-w-2xl mx-auto text-center py-8 md:py-12">
            <div className="text-4xl md:text-6xl mb-3 md:mb-4">📦</div>
            <h3 className="text-lg md:text-xl font-semibold text-gray-800 mb-2">
              เริ่มค้นหาสินค้า
            </h3>
            <p className="text-gray-600 text-sm md:text-base px-4">
              ใส่บาร์โค้ดหรือชื่อสินค้าในช่องค้นหาด้านบน
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// Main page component with Suspense wrapper
export default function ProductSearch() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-4"></div>
          <div className="text-gray-600 text-lg font-medium">กำลังโหลด...</div>
        </div>
      </div>
    }>
      <ProductSearchContent />
    </Suspense>
  );
}