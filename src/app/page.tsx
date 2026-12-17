"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination, Autoplay } from "swiper/modules";
import { ChevronUpIcon } from "@heroicons/react/24/outline";

// Import Swiper styles
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

// Types
interface ProductType {
  id: number;
  name: string;
  emoji: string;
  slug: string;
  image?: string;
  isPopular: boolean;
  _count: {
    products: number;
  };
}

interface Category {
  id: number;
  name: string;
  emoji: string;
  slug: string;
  image?: string;
  typeId: number;
  type: ProductType;
  isPopular: boolean;
  _count: {
    products: number;
  };
}

interface Product {
  id: number;
  code: string;
  name: string;
  description?: string;
  price: number;
  memberPrice?: number;
  promotionPrice?: number;
  conditionPromotion?: string;
  unit?: string;
  productImage?: string;
  labelImage?: string;
  promotionImage?: string;
  slug: string;
  createdAt: string;
  isPopular?: boolean;
  types: Array<{
    type: ProductType;
  }>;
  categories: Array<{
    category: Category;
  }>;
}

interface ProductImage {
  src: string;
  title: string;
  badge: string;
  badgeColor: string;
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export default function SearchPage() {
  // State Management
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedFilter, setSelectedFilter] = useState<string>("all"); // 'all', 'new', 'promotion'
  const [selectedProductTypes, setSelectedProductTypes] = useState<string[]>(["all"]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["all"]);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Data States
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationData | null>(null);

  // Loading States
  const [isLoadingTypes, setIsLoadingTypes] = useState<boolean>(false);
  const [isLoadingCategories, setIsLoadingCategories] =
    useState<boolean>(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Debounce ref
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // เพิ่ม refs สำหรับการเลื่อนหน้าจอ
  const productTypesRef = useRef<HTMLDivElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);
  const productsRef = useRef<HTMLDivElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);

  // เพิ่ม state สำหรับตรวจสอบว่าอยู่ในส่วนสินค้าหรือไม่
  const [isInProductsSection, setIsInProductsSection] = useState(false);

  // ฟังก์ชันเลื่อนหน้าจออย่างนุ่มนวล
  const smoothScrollTo = (element: HTMLElement | null, offset: number = 0) => {
    if (element) {
      const elementPosition = element.offsetTop - offset;
      window.scrollTo({
        top: elementPosition,
        behavior: "smooth",
      });
    }
  };

  // ฟังก์ชันตรวจสอบ mobile
  const isMobileDevice = () => {
    return (
      window.innerWidth <= 768 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      )
    );
  };

  // ฟังก์ชันแสดง modal ถามว่าต้องการเลื่อนลงไหม
  const showScrollConfirmDialog = (categories: Category[], selectedTypes: string[]): Promise<boolean> => {
    return new Promise((resolve) => {
      // // สร้าง modal element
      // const modal = document.createElement('div');
      // modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
      
      // const typeNames = selectedTypes.includes('all') 
      //   ? 'ทั้งหมด'
      //   : selectedTypes.map(id => {
      //       const type = productTypes.find(t => t.id.toString() === id);
      //       return type?.name || id;
      //     }).join(', ');
      
      // const hasCategories = categories.length > 0;
      // const nextSection = hasCategories ? 'หมวดหมู่ย่อย' : 'สินค้า';
      
      // modal.innerHTML = `
      //   <div class="bg-white rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
      //     <div class="text-center mb-6">
      //       <div class="text-4xl mb-3">🎯</div>
      //       <h3 class="text-lg font-bold text-gray-800 mb-2">เลือกประเภทสินค้าแล้ว</h3>
      //       <div class="bg-purple-100 text-purple-800 px-3 py-2 rounded-lg text-sm font-medium mb-4">
      //         ${typeNames}
      //       </div>
      //       <p class="text-gray-600 text-sm">ต้องการเลื่อนลงไปดู${nextSection}ต่อไหม?</p>
      //     </div>
          
      //     <div class="flex gap-3">
      //       <button id="scrollYes" class="flex-1 bg-gradient-to-r from-green-500 to-green-600 text-white py-3 px-4 rounded-xl font-bold hover:from-green-600 hover:to-green-700 transition-all duration-200">
      //         ✅ เลื่อนลง
      //       </button>
      //       <button id="scrollNo" class="flex-1 bg-gradient-to-r from-gray-500 to-gray-600 text-white py-3 px-4 rounded-xl font-bold hover:from-gray-600 hover:to-gray-700 transition-all duration-200">
      //         🏠 อยู่ที่นี่
      //       </button>
      //     </div>
      //   </div>
      // `;
      
      // document.body.appendChild(modal);
      
      // // Event listeners
      // const yesBtn = modal.querySelector('#scrollYes');
      // const noBtn = modal.querySelector('#scrollNo');
      
      // const cleanup = () => {
      //   document.body.removeChild(modal);
      // };
      
      // yesBtn?.addEventListener('click', () => {
      //   cleanup();
      //   resolve(true);
      // });
      
      // noBtn?.addEventListener('click', () => {
      //   cleanup();
      //   resolve(false);
      // });
      
      // // Click outside to close (default: no scroll)
      // modal.addEventListener('click', (e) => {
      //   if (e.target === modal) {
      //     cleanup();
      //     resolve(false);
      //   }
      // });
      resolve(true);
    });
  };

  // ฟังก์ชันย้อนกลับไปเลือกประเภทสินค้า
  const goBackToProductTypes = () => {
    // รีเซ็ตตัวกรอง
    setSelectedProductTypes(["all"]);
    setSelectedCategories(["all"]);
    setSelectedFilter("all");
    setSearchTerm("");
    setCurrentPage(1);

    // เลื่อนกลับไปที่ส่วนประเภทสินค้า
    setTimeout(() => {
      smoothScrollTo(productTypesRef.current, 100);
    }, 100);

    // โหลดข้อมูลใหม่
    handleSearch("", "all", ["all"], ["all"]);
  };

  // ฟังก์ชันตรวจสอบว่าอยู่ในส่วนสินค้าหรือไม่
  useEffect(() => {
    const handleScroll = () => {
      if (productsRef.current && isMobileDevice()) {
        const rect = productsRef.current.getBoundingClientRect();
        const isVisible = rect.top <= window.innerHeight && rect.bottom >= 0;
        setIsInProductsSection(isVisible && products.length > 0);
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll(); // เรียกครั้งแรก

    return () => window.removeEventListener("scroll", handleScroll);
  }, [products.length]);

  // Fetch Product Types
  const fetchProductTypes = useCallback(async () => {
    try {
      setIsLoadingTypes(true);
      const response = await fetch("/api/homepages/product-types");
      const result: ApiResponse<ProductType[]> = await response.json();

      if (result.success) {
        setProductTypes(result.data);
      } else {
        console.error("Failed to fetch product types:", result.error);
      }
    } catch (error) {
      console.error("Error fetching product types:", error);
    } finally {
      setIsLoadingTypes(false);
    }
  }, []);

  // Fetch Categories
  const fetchCategories = useCallback(async (typeId?: string) => {
    try {
      setIsLoadingCategories(true);
      const url =
        typeId && typeId !== "all"
          ? `/api/homepages/categories?typeId=${typeId}`
          : "/api/homepages/categories";

      const response = await fetch(url);
      const result: ApiResponse<Category[]> = await response.json();

      if (result.success) {
        setCategories(result.data);
        return result.data; // return ข้อมูลที่ fetch ได้
      } else {
        console.error("Failed to fetch categories:", result.error);
        return [];
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
      return [];
    } finally {
      setIsLoadingCategories(false);
    }
  }, []);

  // Fetch Products
  const fetchProducts = useCallback(
    async (
      page: number = 1,
      search: string = "",
      filter: string = "all",
      typeIds: string[] = ["all"],
      categoryIds: string[] = ["all"]
    ) => {
      try {
        setIsSearching(true);

        const params = new URLSearchParams({
          page: page.toString(),
          limit: "12",
        });

        if (search) params.append("search", search);
        if (filter !== "all") params.append("filter", filter);
        
        // Handle multiple product types
        if (typeIds.length === 1 && typeIds[0] === "all") {
          // Don't add typeId parameter if "all" is selected
        } else if (typeIds.length > 0 && !(typeIds.length === 1 && typeIds[0] === "all")) {
          // Add multiple typeId parameters
          typeIds.forEach(typeId => {
            if (typeId !== "all") {
              params.append("typeId", typeId);
            }
          });
        }
        
        // Handle multiple categories
        if (categoryIds.length === 1 && categoryIds[0] === "all") {
          // Don't add categoryId parameter if "all" is selected
        } else if (categoryIds.length > 0 && !(categoryIds.length === 1 && categoryIds[0] === "all")) {
          // Add multiple categoryId parameters
          categoryIds.forEach(categoryId => {
            if (categoryId !== "all") {
              params.append("categoryId", categoryId);
            }
          });
        }

        const response = await fetch(`/api/homepages?${params.toString()}`);
        const result: ApiResponse<{
          products: Product[];
          pagination: PaginationData;
        }> = await response.json();

        if (result.success) {
          if (page === 1) {
            setProducts(result.data.products);
          } else {
            // Append for pagination
            setProducts((prev) => [...prev, ...result.data.products]);
          }
          setPagination(result.data.pagination);
        } else {
          console.error("Failed to fetch products:", result.error);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        setIsSearching(false);
        setIsLoadingProducts(false);
      }
    },
    []
  );

  // Load more products (infinite scroll)
  const loadMoreProducts = useCallback(() => {
    if (pagination && pagination.hasNext && !isLoadingProducts) {
      setIsLoadingProducts(true);
      fetchProducts(
        pagination.page + 1,
        searchTerm,
        selectedFilter,
        selectedProductTypes,
        selectedCategories
      );
    }
  }, [
    pagination,
    searchTerm,
    selectedFilter,
    selectedProductTypes,
    selectedCategories,
    isLoadingProducts,
    fetchProducts,
  ]);

  // Handle search and filters
  const handleSearch = useCallback(
    (search: string, filter: string, typeIds: string[], categoryIds: string[]) => {
      setCurrentPage(1);
      fetchProducts(1, search, filter, typeIds, categoryIds);
    },
    [fetchProducts]
  );

  // Event Handlers
  const handleFilterChange = (filter: string) => {
    setSelectedFilter(filter);
    setCurrentPage(1);
    handleSearch(searchTerm, filter, selectedProductTypes, selectedCategories);

    // เลื่อนไปที่ประเภทสินค้าสำหรับ mobile
    if (isMobileDevice()) {
      setTimeout(() => {
        smoothScrollTo(productTypesRef.current, 100);
      }, 100);
    }
  };

  const handleProductTypeChange = async (typeId: string) => {
    let newSelectedTypes: string[] = [];

    if (typeId === "all") {
      // ถ้าเลือก "ทั้งหมด" ให้ล้างการเลือกอื่นๆ
      newSelectedTypes = ["all"];
    } else {
      // ถ้าเลือกประเภทเฉพาะ
      const currentTypes = selectedProductTypes.filter(t => t !== "all");
      
      if (currentTypes.includes(typeId)) {
        // ถ้ามีอยู่แล้ว ให้ลบออก
        newSelectedTypes = currentTypes.filter(t => t !== typeId);
        // ถ้าไม่เหลืออะไร ให้เลือก "ทั้งหมด"
        if (newSelectedTypes.length === 0) {
          newSelectedTypes = ["all"];
        }
      } else {
        // ถ้ายังไม่มี ให้เพิ่มเข้าไป
        newSelectedTypes = [...currentTypes, typeId];
      }
    }

    setSelectedProductTypes(newSelectedTypes);
    setSelectedCategories(["all"]);
    setCurrentPage(1);

    // Fetch categories for selected types
    let fetchedCategories: Category[] = [];
    if (newSelectedTypes.includes("all")) {
      fetchedCategories = await fetchCategories();
    } else {
      // Fetch categories for multiple types
      const allCategories = await Promise.all(
        newSelectedTypes.map(id => fetchCategories(id))
      );
      fetchedCategories = allCategories.flat();
    }

    handleSearch(searchTerm, selectedFilter, newSelectedTypes, ["all"]);

    // ถามผู้ใช้ว่าต้องการเลื่อนลงไหม (สำหรับ mobile)
    if (isMobileDevice()) {
      // สร้าง modal ถาม
      const shouldScroll = await showScrollConfirmDialog(fetchedCategories, newSelectedTypes);
      
      if (shouldScroll) {
        setTimeout(() => {
          const hasCategories = fetchedCategories.length > 0;
          
          if (hasCategories) {
            // ถ้ามีหมวดหมู่ย่อย เลื่อนไปหาหมวดหมู่
            smoothScrollTo(categoriesRef.current, 100);
          } else {
            // ถ้าไม่มีหมวดหมู่ย่อย เลื่อนไปที่สินค้าเลย
            smoothScrollTo(productsRef.current, 100);
          }
        }, 300);
      }
    }
  };

  const handleCategoryChange = (categoryId: string) => {
    let newSelectedCategories: string[] = [];

    if (categoryId === "all") {
      // ถ้าเลือก "ทั้งหมด" ให้ล้างการเลือกอื่นๆ
      newSelectedCategories = ["all"];
    } else {
      // ถ้าเลือกหมวดหมู่เฉพาะ
      const currentCategories = selectedCategories.filter(c => c !== "all");
      
      if (currentCategories.includes(categoryId)) {
        // ถ้ามีอยู่แล้ว ให้ลบออก
        newSelectedCategories = currentCategories.filter(c => c !== categoryId);
        // ถ้าไม่เหลืออะไร ให้เลือก "ทั้งหมด"
        if (newSelectedCategories.length === 0) {
          newSelectedCategories = ["all"];
        }
      } else {
        // ถ้ายังไม่มี ให้เพิ่มเข้าไป
        newSelectedCategories = [...currentCategories, categoryId];
      }
    }

    setSelectedCategories(newSelectedCategories);
    setCurrentPage(1);
    handleSearch(searchTerm, selectedFilter, selectedProductTypes, newSelectedCategories);

    // เลื่อนไปที่ส่วนสินค้าสำหรับ mobile
    if (isMobileDevice()) {
      setTimeout(() => {
        smoothScrollTo(productsRef.current, 100);
      }, 100);
    }
  };

  // Improved search with debounce
  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1);

    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Set new timeout
    searchTimeoutRef.current = setTimeout(() => {
      handleSearch(term, selectedFilter, selectedProductTypes, selectedCategories);
    }, 500); // เพิ่มเป็น 500ms เพื่อให้ผู้ใช้พิมพ์เสร็จก่อน
  };

  const clearAllFilters = () => {
    // Clear search timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    setSearchTerm("");
    setSelectedFilter("all");
    setSelectedProductTypes(["all"]);
    setSelectedCategories(["all"]);
    setCurrentPage(1);
    handleSearch("", "all", ["all"], ["all"]);
  };

  // Utility Functions
  const getProductImages = (product: Product): ProductImage[] => {
    const discount = product.promotionPrice
      ? Math.round(
          ((product.price - product.promotionPrice) / product.price) * 100
        )
      : 0;

    const images: ProductImage[] = [];

    // ตรวจสอบและเพิ่มเฉพาะรูปที่มี
    if (product.productImage) {
      images.push({
        src: product.productImage,
        title: "🛍️ ภาพสินค้า",
        badge: discount > 0 ? `ลด ${discount}%` : "สินค้าใหม่",
        badgeColor: discount > 0 ? "bg-red-500" : "bg-blue-500",
      });
    }

    if (product.labelImage) {
      images.push({
        src: product.labelImage,
        title: "💰 ภาพป้ายราคา",
        badge: `${product.price.toLocaleString()} บาท`,
        badgeColor: "bg-gray-600",
      });
    }

    if (product.promotionImage) {
      images.push({
        src: product.promotionImage,
        title: "🏷️ ภาพโปรโมชั่น",
        badge: product.promotionPrice
          ? `${product.promotionPrice.toLocaleString()} บาท`
          : `${product.price.toLocaleString()} บาท`,
        badgeColor: "bg-green-600",
      });
    }

    // ถ้าไม่มีรูปเลย ให้ใช้ placeholder เดียว
    if (images.length === 0) {
      images.push({
        src: "/images/placeholder-product.png",
        title: "📦 ไม่มีรูปสินค้า",
        badge: "ไม่มีรูป",
        badgeColor: "bg-gray-400",
      });
    }

    return images;
  };

  const getFilteredCategories = (): Category[] => {
    if (selectedProductTypes.includes("all")) return categories;
    return categories.filter(
      (cat) => selectedProductTypes.includes(cat.typeId.toString())
    );
  };

  const isNewProduct = (product: Product): boolean => {
    const createdDate = new Date(product.createdAt);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return createdDate >= yesterday;
  };

  const hasPromotion = (product: Product): boolean => {
    return !!product.promotionPrice;
  };

  // Image Processing Functions
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";

      img.onload = () => {
        if (img.complete && img.naturalWidth > 0) {
          resolve(img);
        } else {
          reject(new Error("Image failed to load properly"));
        }
      };

      img.onerror = (error) => {
        console.error("Image load error:", error);
        reject(new Error(`Failed to load image: ${src}`));
      };

      // ใช้ proxy สำหรับ DigitalOcean Spaces
      if (
        src.includes("digitaloceanspaces.com") ||
        src.includes("sgp1.digitaloceanspaces.com") ||
        src.includes("dilokpan.sgp1.digitaloceanspaces.com") ||
        src.includes("cdn.digitaloceanspaces.com")
      ) {
        const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(src)}`;
        img.src = proxyUrl;
      } else {
        img.src = src;
      }
    });
  };

  // อัปเดตฟังก์ชัน createCombinedImage
  const createCombinedImage = async (
    product: Product
  ): Promise<Blob | null> => {
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      if (!ctx) return null;

      const availableImages = getProductImages(product).filter(
        (img) => img.src !== "/images/placeholder-product.png"
      );

      // ถ้าไม่มีรูปจริง ไม่สร้างรูปรวม
      if (availableImages.length === 0) {
        alert("สินค้านี้ไม่มีรูปภาพให้ดาวน์โหลด");
        return null;
      }

      const width = 400;
      const imageHeight = 300;
      const spacing = 20;
      let headerHeight = 60; // เริ่มต้นด้วยความสูงขั้นต่ำ
      const footerHeight = 60;

      // คำนวณความสูง header แบบ dynamic
      let currentY = 25;

      // เซต context เพื่อวัดข้อความ
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.textAlign = "center";

      // ชื่อสินค้า
      currentY += 25;

      // บาร์โค้ดสินค้า
      currentY += 20;

      // ราคาปกติ
      currentY += 25;

      // ราคาสมาชิก (ถ้ามี)
      if (product.memberPrice) {
        currentY += 20;
      }

      // ราคาโปรโมชั่น (ถ้ามี)
      if (product.promotionPrice) {
        currentY += 20; // ราคาโปรโมชั่น
        currentY += 18; // เปอร์เซ็นต์ส่วนลด
      }

      // เงื่อนไขโปรโมชั่น (ถ้ามี)
      if (product.conditionPromotion) {
        // แบ่งข้อความยาวๆ เป็นหลายบรรทัด
        const maxWidth = width - 40;
        const words = product.conditionPromotion.split(" ");
        let line = "";
        const lines = [];

        // สร้าง temporary context เพื่อวัดความกว้างข้อความ
        const tempCanvas = document.createElement("canvas");
        const tempCtx = tempCanvas.getContext("2d");
        if (tempCtx) {
          tempCtx.font = "12px Arial, sans-serif";

          for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + " ";
            const metrics = tempCtx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && n > 0) {
              lines.push(line);
              line = words[n] + " ";
            } else {
              line = testLine;
            }
          }
          lines.push(line);
        }

        currentY += 18; // หัวข้อเงื่อนไข
        currentY += lines.length * 16; // แต่ละบรรทัดของเงื่อนไข
      }

      // เพิ่มระยะห่างก่อนรูปภาพ
      currentY += 15;

      // อัปเดต headerHeight
      headerHeight = currentY;

      const totalHeight =
        headerHeight +
        imageHeight * availableImages.length +
        spacing * (availableImages.length + 1) +
        footerHeight;

      canvas.width = width;
      canvas.height = totalHeight;

      // Background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, totalHeight);

      // Header - เริ่มวาดข้อมูลสินค้า
      currentY = 25;

      // ชื่อสินค้า
      ctx.fillStyle = "#1f2937";
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(product.name, width / 2, currentY);
      currentY += 25;

      // บาร์โค้ดสินค้า
      ctx.fillStyle = "#6b7280";
      ctx.font = "14px Arial, sans-serif";
      ctx.fillText(`บาร์โค้ดสินค้า: ${product.code}`, width / 2, currentY);
      currentY += 20;

      // ราคาปกติ
      ctx.fillStyle = "#374151";
      ctx.font = "bold 16px Arial, sans-serif";
      ctx.fillText(
        `ราคาปกติ: ${product.price.toLocaleString()} บาท/${
          product.unit || "ชิ้น"
        }`,
        width / 2,
        currentY
      );
      currentY += 20;

      // ราคาสมาชิก (ถ้ามี)
      if (product.memberPrice) {
        ctx.fillStyle = "#3b82f6";
        ctx.font = "bold 15px Arial, sans-serif";
        ctx.fillText(
          `ราคาสมาชิก: ${product.memberPrice.toLocaleString()} บาท/${
            product.unit || "ชิ้น"
          }`,
          width / 2,
          currentY
        );
        currentY += 20;
      }

      // ราคาโปรโมชั่น (ถ้ามี)
      if (product.promotionPrice) {
        ctx.fillStyle = "#dc2626";
        ctx.font = "bold 16px Arial, sans-serif";
        ctx.fillText(
          `ราคาโปรโมชั่น: ${product.promotionPrice.toLocaleString()} บาท/${
            product.unit || "ชิ้น"
          }`,
          width / 2,
          currentY
        );
        currentY += 20;

        // คำนวณเปอร์เซ็นต์ส่วนลด
        const discount = Math.round(
          ((product.price - product.promotionPrice) / product.price) * 100
        );
        ctx.fillStyle = "#dc2626";
        ctx.font = "bold 14px Arial, sans-serif";
        ctx.fillText(`ประหยัด ${discount}%`, width / 2, currentY);
        currentY += 18;
      }

      // เงื่อนไขโปรโมชั่น (ถ้ามี)
      if (product.conditionPromotion) {
        ctx.fillStyle = "#6b7280";
        ctx.font = "12px Arial, sans-serif";

        // แบ่งข้อความยาวๆ เป็นหลายบรรทัด
        const maxWidth = width - 40;
        const words = product.conditionPromotion.split(" ");
        let line = "";
        const lines = [];

        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + " ";
          const metrics = ctx.measureText(testLine);
          const testWidth = metrics.width;
          if (testWidth > maxWidth && n > 0) {
            lines.push(line);
            line = words[n] + " ";
          } else {
            line = testLine;
          }
        }
        lines.push(line);

        // แสดงหัวข้อเงื่อนไข
        ctx.fillStyle = "#6b7280";
        ctx.font = "bold 13px Arial, sans-serif";
        ctx.fillText("เงื่อนไขโปรโมชั่น:", width / 2, currentY);
        currentY += 18;

        // แสดงเงื่อนไขแต่ละบรรทัด
        ctx.font = "12px Arial, sans-serif";
        lines.forEach((line) => {
          ctx.fillText(line.trim(), width / 2, currentY);
          currentY += 16;
        });
      }

      // Load และวาดรูปภาพ
      const loadedImages: HTMLImageElement[] = [];

      // โหลดรูปทั้งหมดก่อน
      for (let i = 0; i < availableImages.length; i++) {
        try {
          console.log(
            `Loading image ${i + 1}/${availableImages.length}:`,
            availableImages[i].src
          );
          const img = await loadImage(availableImages[i].src);
          loadedImages.push(img);
        } catch (error) {
          console.error(`Error loading image ${i}:`, error);
          // ข้ามรูปที่โหลดไม่ได้
          continue;
        }
      }

      // ถ้าไม่มีรูปที่โหลดได้เลย
      if (loadedImages.length === 0) {
        alert("ไม่สามารถโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง");
        return null;
      }

      // วาดรูปที่โหลดได้
      for (let i = 0; i < loadedImages.length; i++) {
        const img = loadedImages[i];
        const y = headerHeight + spacing + i * (imageHeight + spacing);

        try {
          // Image border
          ctx.strokeStyle = "#e5e7eb";
          ctx.lineWidth = 2;
          ctx.strokeRect(spacing, y, width - spacing * 2, imageHeight);

          // Draw image
          ctx.drawImage(
            img,
            spacing + 2,
            y + 2,
            width - spacing * 2 - 4,
            imageHeight - 4
          );

          // Label background
          ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
          ctx.fillRect(spacing + 10, y + imageHeight - 35, 140, 25);

          // Label text
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 12px Arial, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(
            availableImages[i]?.title || `รูปที่ ${i + 1}`,
            spacing + 15,
            y + imageHeight - 18
          );
        } catch (drawError) {
          console.error(`Error drawing image ${i}:`, drawError);
          continue;
        }
      }

      // อัปเดต Footer position ตามจำนวนรูปที่วาดได้จริง
      const actualFooterY =
        headerHeight +
        imageHeight * loadedImages.length +
        spacing * (loadedImages.length + 1);

      // อัปเดตขนาด canvas ใหม่
      const actualTotalHeight = actualFooterY + footerHeight;
      if (actualTotalHeight !== totalHeight) {
        // สร้าง canvas ใหม่ขนาดที่ถูกต้อง
        const newCanvas = document.createElement("canvas");
        const newCtx = newCanvas.getContext("2d");
        if (newCtx) {
          newCanvas.width = width;
          newCanvas.height = actualTotalHeight;
          newCtx.drawImage(canvas, 0, 0);

          // Footer
          newCtx.fillStyle = "#6b7280";
          newCtx.font = "12px Arial, sans-serif";
          newCtx.textAlign = "center";
          newCtx.fillText(
            `สร้างโดยเว็บแอปดิลกภัณฑ์ • ${new Date().toLocaleDateString(
              "th-TH"
            )}`,
            width / 2,
            actualFooterY + 30
          );

          return new Promise((resolve) => {
            newCanvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
          });
        }
      }

      // Footer
      ctx.fillStyle = "#6b7280";
      ctx.font = "12px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `สร้างโดยเว็บแอปดิลกภัณฑ์ • ${new Date().toLocaleDateString("th-TH")}`,
        width / 2,
        actualFooterY + 30
      );

      return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
      });
    } catch (error) {
      console.error("Error creating combined image:", error);
      return null;
    }
  };

  // เพิ่มฟังก์ชันตรวจสอบ mobile
  const isMobile = () => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  };

  // ฟังก์ชันแสดงรูปในหน้าจอใหม่สำหรับ mobile
  const showImageInNewWindow = (blob: Blob, filename: string) => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

    if (isIOS) {
      // วิธีที่ 1: ใช้ navigation.share API (สำหรับ iOS ที่รองรับ)
      if (navigator.share) {
        const reader = new FileReader();
        reader.onload = async function (e) {
          try {
            const dataUrl = e.target?.result as string;

            // แปลง data URL กลับเป็น blob
            const response = await fetch(dataUrl);
            const imageBlob = await response.blob();
            const file = new File([imageBlob], filename, { type: "image/png" });

            await navigator.share({
              title: "รูปสินค้าจากดิลกภัณฑ์",
              text: "รูปสินค้าที่สร้างจากเว็บแอป",
              files: [file],
            });
          } catch (error) {
            console.error("Share failed:", error);
            // ถ้า share ไม่ได้ ให้ fallback ไปวิธีอื่น
            fallbackToDataUrl();
          }
        };
        reader.readAsDataURL(blob);
      } else {
        fallbackToDataUrl();
      }

      // Fallback function สำหรับ iOS ที่ไม่รองรับ share API
      function fallbackToDataUrl() {
        const reader = new FileReader();
        reader.onload = function (e) {
          const dataUrl = e.target?.result as string;

          // สร้าง HTML สำหรับแสดงรูป
          const imageHTML = `
            <!DOCTYPE html>
            <html>
              <head>
                <title>${filename}</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                  body {
                    margin: 0;
                    padding: 20px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
                    min-height: 100vh;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                  }
                  .container {
                    max-width: 100%;
                    text-align: center;
                    background: white;
                    border-radius: 20px;
                    padding: 20px;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                  }
                  img {
                    max-width: 100%;
                    height: auto;
                    border-radius: 15px;
                    margin: 20px 0;
                    box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                  }
                  .back-btn {
                    background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
                    color: white;
                    border: none;
                    padding: 15px 30px;
                    border-radius: 15px;
                    font-size: 16px;
                    font-weight: bold;
                    margin: 20px 0;
                    cursor: pointer;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                  }
                  .step {
                    background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%);
                    border: 2px solid #48cae4;
                    border-radius: 15px;
                    padding: 20px;
                    margin: 15px 0;
                    text-align: left;
                  }
                  .line-link {
                    background: linear-gradient(135deg, #00c300 0%, #009900 100%);
                    color: white;
                    text-decoration: none;
                    padding: 15px 30px;
                    border-radius: 15px;
                    font-size: 16px;
                    font-weight: bold;
                    display: inline-block;
                    margin: 10px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                  }
                  .phone-link {
                    background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
                    color: white;
                    text-decoration: none;
                    padding: 15px 30px;
                    border-radius: 15px;
                    font-size: 16px;
                    font-weight: bold;
                    display: inline-block;
                    margin: 10px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                  }
                </style>
              </head>
              <body>
                <div class="container">
                  <button onclick="goBack()" class="back-btn">
                    ← กลับไปหน้าค้นหา
                  </button>
                  
                  <div class="step">
                    <h4 style="margin: 0 0 15px 0; color: #2c5282; font-size: 18px; text-align: center;">📋 ขั้นตอนการสั่งซื้อสินค้า</h4>
                    <ol style="margin: 10px 0; padding-left: 25px; color: #2d3748; font-size: 14px;">
                      <li style="margin: 10px 0; line-height: 1.6;"><strong>📸 แคปหน้าจอ/บันทึกภาพหน้าจอ</strong> สินค้าที่ต้องการสั่ง</li>
                      <li style="margin: 10px 0; line-height: 1.6;"><strong>📱 ส่งภาพหน้าจอ และ แจ้งจำนวนที่ต้องการ</strong> มาที่ Line ร้านดิลกภัณฑ์</li>
                    </ol>
                    
                    <div style="text-align: center; margin: 20px 0;">
                      <div style="margin: 10px 0; font-weight: bold; color: #2c5282;">📞 ติดต่อเรา</div>
                      <a href="https://lin.ee/NRc1kIm" target="_blank" class="line-link">
                        💬 Line: @dilokphan
                      </a>
                      <a href="tel:055-320844" class="phone-link">
                        📞 055-320844 กด 11
                      </a>
                    </div>
                  </div>

                  <img src="${dataUrl}" alt="${filename}" id="productImage" />
                  
                  <div style="background: #f3f4f6; padding: 15px; border-radius: 15px; margin: 20px 0; font-size: 10px; color: #6b7280; text-align: left;">
                    <p style="margin: 0; line-height: 1.4;">
                      <strong>หมายเหตุ :</strong> บริษัทฯ สงวนสิทธิ์ในการเปลี่ยนแปลงราคาและสินค้าหรือระงับจำหน่ายในกรณีที่เกิดจากการผิดพลาดจากการพิมพ์ หรือสินค้าขาดตลาด หรือจำหน่ายหมดก่อนกำหนด หรือปฏิบัติตามคำสั่งของราชการ หรือเหตุอื่นใดโดยไม่ต้องแจ้งให้ทราบล่วงหน้า ราคาปกติของสินค้าเป็นราคา ณ วันที่สั่งพิมพ์เอกสารนี้ ทั้งนี้ ราคาดังกล่าวอาจมีการเปลี่ยนแปลง ในช่วงระยะเวลาที่จัดโปรโมชั่น
                    </p>
                  </div>
                </div>
                
                <script>
                  function goBack() {
                    // ไปที่ลิงก์หลัก
                    window.location.href = 'https://dilokphan.com/';
                  }
                </script>
              </body>
            </html>
          `;

          // เปิดรูปในแท็บเดียวกัน
          document.open();
          document.write(imageHTML);
          document.close();
        };
        reader.readAsDataURL(blob);
      }
    } else {
      // สำหรับ Android และ Desktop
      const url = URL.createObjectURL(blob);
      const newWindow = window.open("", "_blank");

      if (newWindow) {
        newWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${filename}</title>
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <style>
                body {
                  margin: 0;
                  padding: 20px;
                  background: linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%);
                  font-family: Arial, sans-serif;
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  min-height: 100vh;
                  justify-content: center;
                }
                .container {
                  max-width: 100%;
                  text-align: center;
                  background: white;
                  border-radius: 20px;
                  padding: 20px;
                  box-shadow: 0 10px 30px rgba(0,0,0,0.2);
                }
                img {
                  max-width: 100%;
                  height: auto;
                  border-radius: 15px;
                  box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                  margin: 20px 0;
                }
                .back-btn {
                  background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
                  color: white;
                  border: none;
                  padding: 15px 30px;
                  border-radius: 15px;
                  font-size: 16px;
                  font-weight: bold;
                  margin: 20px 0;
                  cursor: pointer;
                  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                }
                .step {
                  background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%);
                  border: 2px solid #48cae4;
                  border-radius: 15px;
                  padding: 20px;
                  margin: 15px 0;
                  text-align: left;
                }
                .line-link {
                  background: linear-gradient(135deg, #00c300 0%, #009900 100%);
                  color: white;
                  text-decoration: none;
                  padding: 15px 30px;
                  border-radius: 15px;
                  font-size: 16px;
                  font-weight: bold;
                  display: inline-block;
                  margin: 10px;
                  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                }
                .phone-link {
                  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
                  color: white;
                  text-decoration: none;
                  padding: 15px 30px;
                  border-radius: 15px;
                  font-size: 16px;
                  font-weight: bold;
                  display: inline-block;
                  margin: 10px;
                  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                }
              </style>
            </head>
            <body>
              <div class="container">
                <button onclick="goBack()" class="back-btn">
                  ← กลับไปหน้าค้นหา
                </button>
                
                <div class="step">
                  <h4 style="margin: 0 0 15px 0; color: #2c5282; font-size: 18px; text-align: center;">📋 ขั้นตอนการสั่งซื้อสินค้า</h4>
                  <ol style="margin: 10px 0; padding-left: 25px; color: #2d3748; font-size: 14px;">
                    <li style="margin: 10px 0; line-height: 1.6;"><strong>📸 แคปหน้าจอ/บันทึกภาพหน้าจอ</strong> สินค้าที่ต้องการสั่ง</li>
                    <li style="margin: 10px 0; line-height: 1.6;"><strong>📱 ส่งภาพหน้าจอ และ แจ้งจำนวนที่ต้องการ</strong> มาที่ Line ร้านดิลกภัณฑ์</li>
                  </ol>
                  
                  <div style="text-align: center; margin: 20px 0;">
                    <div style="margin: 10px 0; font-weight: bold; color: #2c5282;">📞 ติดต่อเรา</div>
                    <a href="https://lin.ee/NRc1kIm" target="_blank" class="line-link">
                      💬 Line: @dilokphan
                    </a>
                    <a href="tel:055-320844" class="phone-link">
                      📞 055-320844 กด 11
                    </a>
                  </div>
                </div>
                
                <img src="${url}" alt="${filename}" />
                
                <div style="background: #f3f4f6; padding: 15px; border-radius: 15px; margin: 20px 0; font-size: 10px; color: #6b7280; text-align: left;">
                  <p style="margin: 0; line-height: 1.4;">
                    <strong>หมายเหตุ :</strong> บริษัทฯ สงวนสิทธิ์ในการเปลี่ยนแปลงราคาและสินค้าหรือระงับจำหน่ายในกรณีที่เกิดจากการผิดพลาดจากการพิมพ์ หรือสินค้าขาดตลาด หรือจำหน่ายหมดก่อนกำหนด หรือปฏิบัติตามคำสั่งของราชการ หรือเหตุอื่นใดโดยไม่ต้องแจ้งให้ทราบล่วงหน้า ราคาปกติของสินค้าเป็นราคา ณ วันที่สั่งพิมพ์เอกสารนี้ ทั้งนี้ ราคาดังกล่าวอาจมีการเปลี่ยนแปลง ในช่วงระยะเวลาที่จัดโปรโมชั่น
                  </p>
                </div>
              </div>
              
              <script>
                function goBack() {
                  // ไปที่ลิงก์หลัก
                  window.location.href = 'https://dilokphan.com/';
                }
              </script>
            </body>
          </html>
        `);
      } else {
        const link = document.createElement("a");
        link.download = filename;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
      }
    }
  };

  const downloadCombinedImage = async (product: Product): Promise<void> => {
    try {
      // แสดง loading
      const loadingEl = document.createElement("div");
      loadingEl.innerHTML = `
        <div style="
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0,0,0,0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          color: white;
          font-size: 18px;
          font-weight: bold;
        ">
          <div style="text-align: center;">
            <div style="font-size: 48px; margin-bottom: 20px; animation: spin 1s linear infinite;">🔄</div>
            <div>กำลังสร้างรูปภาพ...</div>
          </div>
        </div>
        <style>
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        </style>
      `;
      document.body.appendChild(loadingEl);

      const blob = await createCombinedImage(product);

      // ลบ loading
      document.body.removeChild(loadingEl);

      if (!blob) {
        return; // Alert already shown in createCombinedImage
      }

      const filename = `${product.name}_${Date.now()}.png`;

      // ตรวจสอบว่าเป็น mobile หรือไม่
      if (isMobile()) {
        // สำหรับ mobile: แสดงรูปในหน้าใหม่พร้อมคำแนะนำ
        showImageInNewWindow(blob, filename);
      } else {
        // สำหรับ desktop: ดาวน์โหลดตรงๆ
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = filename;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);

        // แสดงข้อความยืนยัน
        const successEl = document.createElement("div");
        successEl.innerHTML = `
          <div style="
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #10b981, #059669);
            color: white;
            padding: 16px 24px;
            border-radius: 12px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 9999;
            font-weight: bold;
            animation: slideIn 0.3s ease-out;
          ">
            ✅ บันทึกรูปสำเร็จ!
          </div>
          <style>
            @keyframes slideIn {
              from { transform: translateX(100%); opacity: 0; }
              to { transform: translateX(0); opacity: 1; }
            }
          </style>
        `;
        document.body.appendChild(successEl);

        setTimeout(() => {
          if (document.body.contains(successEl)) {
            document.body.removeChild(successEl);
          }
        }, 3000);
      }
    } catch (error) {
      console.error("Error downloading image:", error);
      alert("ไม่สามารถสร้างรูปภาพได้ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Effects
  useEffect(() => {
    fetchProductTypes();
    fetchCategories();
    // รองรับลิงก์ค้นหาจากภายนอก เช่น https://dilokphan.com/?search=8889247201713
    const initialSearch =
      new URLSearchParams(window.location.search).get("search")?.trim() || "";
    if (initialSearch) setSearchTerm(initialSearch);
    fetchProducts(1, initialSearch);
  }, [fetchProductTypes, fetchCategories, fetchProducts]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      {/* Header - Responsive Sticky */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm shadow-lg border-b border-gray-200">
        <div className="container mx-auto max-w-7xl p-4">
          <div className="text-center mb-4">
            <h1 className="text-2xl md:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              🔍 ค้นหาสินค้า
            </h1>
            <p className="text-gray-600 text-sm md:text-base mt-1 whitespace-nowrap overflow-hidden text-ellipsis">
              ค้นหาสินค้าและโปรโมชั่น
            </p>
          </div>

          {/* Search Input */}
          <div className="relative max-w-2xl mx-auto">
            <div className="absolute left-3 md:left-4 top-1/2 transform -translate-y-1/2 text-gray-400 text-lg md:text-xl z-20 pointer-events-none select-none">
              🔍
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="พิมพ์ชื่อสินค้าหรือบาร์โค้ดสินค้าที่ต้องการ..."
              className="w-full text-base md:text-lg p-3 md:p-4 pl-11 md:pl-12 pr-12 border-2 border-gray-300 rounded-2xl focus:border-blue-500 focus:outline-none bg-white shadow-sm placeholder-gray-400 relative z-10"
              style={{ paddingLeft: "2.75rem" }}
            />
            {searchTerm && (
              <button
                onClick={clearAllFilters}
                className="absolute right-3 md:right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg md:text-xl bg-gray-100 hover:bg-gray-200 rounded-full w-7 h-7 md:w-8 md:h-8 flex items-center justify-center transition-colors z-20"
              >
                ✕
              </button>
            )}
            {/* Search indicator */}
            {searchTerm && isSearching && (
              <div className="absolute right-12 md:right-14 top-1/2 transform -translate-y-1/2 text-blue-500 text-sm animate-pulse z-20">
                ค้นหา...
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-7xl p-4 space-y-6">
        {/* Filters */}
        <div
          ref={filtersRef}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 md:p-6 shadow-lg"
        >
          {/* Filter Buttons */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-600 mb-3 flex items-center">
              <span className="mr-2">🎯</span>
              ตัวกรอง
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <button
                onClick={() => handleFilterChange("all")}
                className={`p-3 rounded-xl border-2 transition-all duration-200 ${
                  selectedFilter === "all"
                    ? "bg-purple-500 text-white border-transparent shadow-lg"
                    : "bg-white text-gray-700 border-gray-200 hover:border-purple-300 hover:bg-purple-50"
                }`}
              >
                <div className="text-2xl mb-1">🛍️</div>
                <div className="text-sm font-semibold">ทั้งหมด</div>
              </button>

              <button
                onClick={() => handleFilterChange("new")}
                className={`p-3 rounded-xl border-2 transition-all duration-200 ${
                  selectedFilter === "new"
                    ? "bg-blue-500 text-white border-transparent shadow-lg"
                    : "bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:bg-blue-50"
                }`}
              >
                <div className="text-2xl mb-1">✨</div>
                <div className="text-sm font-semibold">ของใหม่วันนี้</div>
              </button>

              <button
                onClick={() => handleFilterChange("promotion")}
                className={`p-3 rounded-xl border-2 transition-all duration-200 ${
                  selectedFilter === "promotion"
                    ? "bg-red-500 text-white border-transparent shadow-lg"
                    : "bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:bg-red-50"
                }`}
              >
                <div className="text-2xl mb-1">🏷️</div>
                <div className="text-sm font-semibold">โปรโมชั่น</div>
              </button>

              <button
                onClick={() => handleFilterChange("popular")}
                className={`p-3 rounded-xl border-2 transition-all duration-200 ${
                  selectedFilter === "popular"
                    ? "bg-yellow-500 text-white border-transparent shadow-lg"
                    : "bg-white text-gray-700 border-gray-200 hover:border-yellow-300 hover:bg-yellow-50"
                }`}
              >
                <div className="text-2xl mb-1">✅</div>
                <div className="text-sm font-semibold">ถูกชัวร์ ขายก็รวย ใช้ก็ดี</div>
              </button>
            </div>
          </div>

          {/* Product Types */}
          <div ref={productTypesRef} className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-600 flex items-center">
                <span className="mr-2">📂</span>
                ประเภทสินค้า
              </h3>
              <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                💡 เลือกได้หลายประเภท
              </div>
            </div>
            {isLoadingTypes ? (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="animate-pulse bg-gray-200 rounded-xl h-20"
                  ></div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 md:gap-4">
                <button
                  onClick={() => handleProductTypeChange("all")}
                  className={`p-3 md:p-4 rounded-2xl border-2 transition-all duration-200 transform hover:scale-105 ${
                    selectedProductTypes.includes("all")
                      ? "bg-purple-500 text-white border-transparent shadow-xl"
                      : "bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:bg-blue-50 shadow-md"
                  }`}
                >
                  <div className="text-2xl md:text-3xl mb-1 md:mb-2">🛍️</div>
                  <div className="text-xs md:text-sm font-semibold leading-tight">
                    ทั้งหมด
                  </div>
                </button>

                {productTypes.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => handleProductTypeChange(type.id.toString())}
                    className={`relative p-3 md:p-4 rounded-2xl border-2 transition-all duration-200 transform hover:scale-105 ${
                      selectedProductTypes.includes(type.id.toString())
                        ? "bg-purple-500 text-white border-transparent shadow-xl"
                        : "bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:bg-blue-50 shadow-md"
                    }`}
                  >
                    {selectedProductTypes.includes(type.id.toString()) && (
                      <div className="absolute -top-1 -right-1 bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                        ✓
                      </div>
                    )}
                    <div className="text-2xl md:text-3xl mb-1 md:mb-2">
                      {type.emoji || "📦"}
                    </div>
                    <div className="text-xs md:text-sm font-semibold leading-tight">
                      {type.name}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      ({type._count.products})
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Categories */}
          {!selectedProductTypes.includes("all") &&
            getFilteredCategories().length > 0 && (
              <div
                ref={categoriesRef}
                className="border-t border-gray-200 pt-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-gray-600 flex items-center">
                    <span className="mr-2">📁</span>
                    หมวดหมู่ย่อย
                  </h3>
                  <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                    💡 เลือกได้หลายหมวดหมู่
                  </div>
                </div>
                {isLoadingCategories ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className="animate-pulse bg-gray-200 rounded-xl h-16"
                      ></div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
                    <button
                      onClick={() => handleCategoryChange("all")}
                      className={`p-3 md:p-4 rounded-2xl border-2 transition-all duration-200 transform hover:scale-105 ${
                        selectedCategories.includes("all")
                          ? "bg-blue-500 text-white border-transparent shadow-xl"
                          : "bg-white text-gray-700 border-gray-200 hover:border-purple-300 hover:bg-purple-50 shadow-md"
                      }`}
                    >
                      <div className="text-2xl md:text-3xl mb-1 md:mb-2">
                        🔀
                      </div>
                      <div className="text-xs md:text-sm font-semibold leading-tight">
                        ทั้งหมด
                      </div>
                    </button>

                    {getFilteredCategories().map((category) => (
                      <button
                        key={category.id}
                        onClick={() =>
                          handleCategoryChange(category.id.toString())
                        }
                        className={`relative p-3 md:p-4 rounded-2xl border-2 transition-all duration-200 transform hover:scale-105 ${
                          selectedCategories.includes(category.id.toString())
                            ? "bg-blue-500 text-white border-transparent shadow-xl"
                            : "bg-white text-gray-700 border-gray-200 hover:border-purple-300 hover:bg-purple-50 shadow-md"
                        }`}
                      >
                        {selectedCategories.includes(category.id.toString()) && (
                          <div className="absolute -top-1 -right-1 bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                            ✓
                          </div>
                        )}
                        <div className="text-2xl md:text-3xl mb-1 md:mb-2">
                          {category.emoji || "📁"}
                        </div>
                        <div className="text-xs md:text-sm font-semibold leading-tight">
                          {category.name}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          ({category._count.products})
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          {/* Active Filters Info */}
          {(selectedFilter !== "all" ||
            !selectedProductTypes.includes("all") ||
            !selectedCategories.includes("all") ||
            searchTerm) && (
            <div className="mt-4 p-3 bg-gradient-to-r from-purple-100 to-blue-100 rounded-xl border border-purple-200">
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-purple-600 font-medium">
                    🎯 กำลังแสดง:
                  </span>
                  {selectedFilter !== "all" && (
                    <span className="bg-purple-500 text-white px-2 py-1 rounded-full text-xs font-medium">
                      {selectedFilter === "new"
                        ? "✨ ของใหม่วันนี้"
                        : selectedFilter === "promotion"
                        ? "🏷️ โปรโมชั่น"
                        : "✅ ถูกชัวร์ ขายก็รวย ใช้ก็ดี"}
                    </span>
                  )}
                  {!selectedProductTypes.includes("all") && (
                    <>
                      {selectedProductTypes.map(typeId => {
                        const type = productTypes.find(t => t.id.toString() === typeId);
                        return type ? (
                          <span key={typeId} className="bg-blue-500 text-white px-2 py-1 rounded-full text-xs font-medium">
                            {type.name}
                          </span>
                        ) : null;
                      })}
                    </>
                  )}
                  {!selectedCategories.includes("all") && (
                    <>
                      {selectedCategories.map(categoryId => {
                        const category = categories.find(c => c.id.toString() === categoryId);
                        return category ? (
                          <span key={categoryId} className="bg-green-500 text-white px-2 py-1 rounded-full text-xs font-medium">
                            {category.name}
                          </span>
                        ) : null;
                      })}
                    </>
                  )}
                  {searchTerm && (
                    <span className="bg-orange-500 text-white px-2 py-1 rounded-full text-xs font-medium">
                      "{searchTerm}"
                    </span>
                  )}
                </div>
                <button
                  onClick={clearAllFilters}
                  className="text-purple-600 hover:text-purple-800 text-sm font-medium whitespace-nowrap"
                >
                  ล้างทั้งหมด
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Results Header */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 shadow-lg">
          <div className="flex justify-between items-center">
            <h2 className="text-lg md:text-xl font-bold text-gray-800 flex items-center">
              <span className="mr-2">🛒</span>
              ผลการค้นหา
            </h2>
            {pagination && (
              <span className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-3 md:px-4 py-2 rounded-full text-sm font-bold shadow-lg">
                {pagination.total.toLocaleString()} รายการ
              </span>
            )}
          </div>
        </div>

        {/* Loading State */}
        {isSearching && products.length === 0 && (
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-lg text-center">
            <div className="text-4xl mb-4 animate-spin">🔄</div>
            <p className="text-gray-600 text-lg">กำลังค้นหา...</p>
          </div>
        )}

        {/* Results */}
        {!isSearching && products.length === 0 && (
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-lg text-center">
            <div className="text-5xl md:text-6xl mb-4">😔</div>
            <p className="text-lg md:text-xl text-gray-600 mb-2 font-semibold">
              ไม่พบสินค้าที่ค้นหา
            </p>
            <p className="text-gray-400 mb-6">
              ลองเปลี่ยนคำค้นหาหรือตัวกรองใหม่
            </p>
            <button
              onClick={clearAllFilters}
              className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl font-bold hover:from-blue-600 hover:to-purple-600 active:scale-95 transition-all duration-200 shadow-lg"
            >
              🔄 ล้างการค้นหา
            </button>
          </div>
        )}

        {/* Products Grid */}
        {products.length > 0 && (
          <div
            ref={productsRef}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6"
          >
            {products.map((product) => {
              const images = getProductImages(product);
              const mainType = product.types[0]?.type;
              const mainCategory = product.categories[0]?.category;
              const hasRealImages = images.some(
                (img) => img.src !== "/images/placeholder-product.png"
              );

              return (
                <div
                  key={product.id}
                  className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 md:p-5 shadow-lg border border-gray-100 hover:shadow-xl transition-all duration-300"
                >
                  <div className="space-y-4">
                    {/* Product Category Tags */}
                    <div className="flex flex-wrap gap-2 mb-2">
                      {product.isPopular && (
                        <span className="bg-yellow-100 text-yellow-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          ✅ ถูกชัวร์ ขายก็รวย ใช้ก็ดี
                        </span>
                      )}
                      {isNewProduct(product) && (
                        <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          ✨ ใหม่
                        </span>
                      )}
                      {hasPromotion(product) && (
                        <span className="bg-red-100 text-red-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          🏷️ โปรโมชั่น
                        </span>
                      )}
                      {!hasRealImages && (
                        <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          📷 ไม่มีรูป
                        </span>
                      )}
                      {mainType && (
                        <span className="bg-purple-100 text-purple-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          {mainType.emoji}
                          {mainType.name}
                        </span>
                      )}
                      {mainCategory && (
                        <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                          {mainCategory.emoji}
                          {mainCategory.name}
                        </span>
                      )}
                    </div>

                    {/* Product Image Slider - แสดงเฉพาะเมื่อมีรูป */}
                    {hasRealImages && (
                      <div className="relative">
                        <Swiper
                          modules={[Navigation, Pagination, Autoplay]}
                          spaceBetween={10}
                          slidesPerView={1}
                          navigation={{
                            prevEl: `.swiper-button-prev-${product.id}`,
                            nextEl: `.swiper-button-next-${product.id}`,
                          }}
                          pagination={{
                            el: `.swiper-pagination-${product.id}`,
                            clickable: true,
                          }}
                          autoplay={false}
                          className="h-56 md:h-72 lg:h-80 rounded-2xl overflow-hidden shadow-lg"
                        >
                          {images
                            .filter(
                              (img) =>
                                img.src !== "/images/placeholder-product.png"
                            )
                            .map((image, index) => (
                              <SwiperSlide key={index}>
                                <div className="relative h-full w-full bg-gradient-to-br from-gray-100 to-gray-200">
                                  <img
                                    src={image.src}
                                    alt={image.title}
                                    className="w-full h-full object-contain bg-white rounded-2xl shadow-inner"
                                    style={{
                                      objectFit: "contain",
                                      padding: "8px",
                                    }}
                                    onError={(e) => {
                                      // หากรูปโหลดไม่ได้ ให้ซ่อน slide นี้
                                      e.currentTarget.style.display = "none";
                                    }}
                                  />

                                  {/* Gradient Overlay for better text visibility */}
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20 rounded-2xl pointer-events-none"></div>

                                  {/* Badge */}
                                  <div
                                    className={`absolute top-3 md:top-4 right-3 md:right-4 ${image.badgeColor} text-white px-3 md:px-4 py-2 md:py-3 rounded-full font-bold text-xs md:text-sm shadow-xl backdrop-blur-sm`}
                                  >
                                    {image.badge}
                                  </div>

                                  {/* Title */}
                                  <div className="absolute bottom-3 md:bottom-4 left-3 md:left-4 bg-black/80 backdrop-blur-sm text-white px-3 md:px-4 py-2 md:py-3 rounded-xl font-medium text-sm md:text-base shadow-xl border border-white/20">
                                    {image.title}
                                  </div>

                                  {/* Counter */}
                                  <div className="absolute top-3 md:top-4 left-3 md:left-4 bg-white/90 backdrop-blur-sm text-gray-800 px-3 md:px-4 py-2 md:py-3 rounded-full font-bold text-xs md:text-sm shadow-xl border border-gray-200">
                                    {index + 1} /{" "}
                                    {
                                      images.filter(
                                        (img) =>
                                          img.src !==
                                          "/images/placeholder-product.png"
                                      ).length
                                    }
                                  </div>

                                  {/* Image Type Indicator */}
                                  <div className="absolute bottom-3 md:bottom-4 right-3 md:right-4 bg-blue-500/80 backdrop-blur-sm text-white px-2 md:px-3 py-1 md:py-2 rounded-lg font-medium text-xs md:text-sm shadow-lg">
                                    {image.src.includes("product")
                                      ? "📦 สินค้า"
                                      : image.src.includes("label")
                                      ? "🏷️ ป้าย"
                                      : image.src.includes("promotion")
                                      ? "🎁 โปรโมชั่น"
                                      : "📷 รูปภาพ"}
                                  </div>
                                </div>
                              </SwiperSlide>
                            ))}
                        </Swiper>

                        {/* Navigation Buttons - แสดงเฉพาะเมื่อมีรูปมากกว่า 1 รูป */}
                        {images.filter(
                          (img) => img.src !== "/images/placeholder-product.png"
                        ).length > 1 && (
                          <>
                            <button
                              className={`swiper-button-prev-${product.id} absolute left-2 md:left-4 top-1/2 transform -translate-y-1/2 z-20 bg-white/95 backdrop-blur-sm hover:bg-white text-gray-800 rounded-full w-12 h-12 md:w-14 md:h-14 flex items-center justify-center shadow-xl text-xl md:text-2xl font-bold transition-all duration-200 active:scale-95 border-2 border-white/50 hover:border-white/80`}
                            >
                              ‹
                            </button>
                            <button
                              className={`swiper-button-next-${product.id} absolute right-2 md:right-4 top-1/2 transform -translate-y-1/2 z-20 bg-white/95 backdrop-blur-sm hover:bg-white text-gray-800 rounded-full w-12 h-12 md:w-14 md:h-14 flex items-center justify-center shadow-xl text-xl md:text-2xl font-bold transition-all duration-200 active:scale-95 border-2 border-white/50 hover:border-white/80`}
                            >
                              ›
                            </button>
                          </>
                        )}

                        {/* Pagination */}
                        <div
                          className={`swiper-pagination-${product.id} absolute bottom-4 left-1/2 transform -translate-x-1/2 z-20`}
                        ></div>
                      </div>
                    )}

                    {/* ถ้าไม่มีรูป แสดง placeholder แทน */}
                    {!hasRealImages && (
                      <div className="h-56 md:h-72 lg:h-80 rounded-2xl bg-gradient-to-br from-gray-100 via-gray-50 to-gray-200 flex items-center justify-center shadow-lg border-2 border-dashed border-gray-300">
                        <div className="text-center text-gray-400 p-8">
                          <div className="text-5xl md:text-6xl mb-4 opacity-50">
                            📷
                          </div>
                          <p className="text-sm md:text-base font-medium">
                            ไม่มีรูปสินค้า
                          </p>
                          <p className="text-xs md:text-sm mt-2 opacity-75">
                            รูปภาพจะแสดงที่นี่
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Product Info */}
                    <div>
                      <h3 className="text-lg md:text-xl font-bold text-gray-800 leading-tight mb-2">
                        {product.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-2">
                        บาร์โค้ดสินค้า: {product.code}
                      </p>
                      {product.description && (
                        <p className="text-sm text-gray-500 line-clamp-2">
                          {product.description}
                        </p>
                      )}
                    </div>

                    {/* Price and Actions */}
                    <div className="pt-3 border-t border-gray-200">
                      {/* Price Info */}
                      <div className="mb-3">
                        {/* ราคาปกติ */}
                        <div className="text-xl md:text-2xl font-bold text-gray-800 mb-2">
                          ราคาปกติ: {product.price.toLocaleString()} บาท/
                          {product.unit || "ชิ้น"}
                        </div>

                        {/* ราคาสมาชิก (ถ้ามี) */}
                        {product.memberPrice && (
                          <div className="text-lg md:text-xl text-blue-600 font-bold mb-2">
                            ราคาสมาชิก: {product.memberPrice.toLocaleString()}{" "}
                            บาท/{product.unit || "ชิ้น"}
                          </div>
                        )}

                        {/* ราคาโปรโมชั่นและเงื่อนไข (ถ้ามี) */}
                        {product.promotionPrice && (
                          <div className="bg-red-50 border border-red-200 rounded-xl p-3 mt-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-red-600 font-bold text-lg md:text-xl">
                                🏷️ ราคาโปรโมชั่น:{" "}
                                {product.promotionPrice.toLocaleString()} บาท/
                                {product.unit || "ชิ้น"}
                              </span>
                              <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                                ลด{" "}
                                {Math.round(
                                  ((product.price - product.promotionPrice) /
                                    product.price) *
                                    100
                                )}
                                %
                              </span>
                            </div>

                            {/* เงื่อนไขโปรโมชั่น */}
                            {product.conditionPromotion && (
                              <div className="text-sm text-red-600 bg-red-100 px-2 py-1 rounded-lg">
                                📋 เงื่อนไข: {product.conditionPromotion}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <button
                        onClick={() => downloadCombinedImage(product)}
                        disabled={!hasRealImages}
                        className={`w-full px-4 py-3 rounded-xl font-bold text-sm transition-all duration-200 shadow-lg ${
                          hasRealImages
                            ? "bg-gradient-to-r from-purple-500 to-purple-600 text-white hover:from-purple-600 hover:to-purple-700 active:scale-95"
                            : "bg-gray-300 text-gray-500 cursor-not-allowed"
                        }`}
                      >
                        {hasRealImages
                          ? "📱 กด เพื่อดู รูปภาพขนาดใหญ่"
                          : "📷 ไม่มีรูป"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Load More Button */}
        {pagination && pagination.hasNext && (
          <div className="text-center">
            <button
              onClick={loadMoreProducts}
              disabled={isLoadingProducts}
              className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-8 py-4 rounded-2xl font-bold hover:from-blue-600 hover:to-purple-600 active:scale-95 transition-all duration-200 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoadingProducts ? (
                <>
                  <span className="animate-spin mr-2">🔄</span>
                  กำลังโหลด...
                </>
              ) : (
                <>
                  📋 โหลดเพิ่มเติม ({pagination.total - products.length} รายการ)
                </>
              )}
            </button>
          </div>
        )}

        {/* Pagination Info */}
        {pagination && (
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 shadow-lg text-center">
            <p className="text-gray-600 text-sm">
              แสดงสินค้า {products.length} จาก{" "}
              {pagination.total.toLocaleString()} รายการ
              {pagination.totalPages > 1 && (
                <span className="ml-2">
                  (หน้า {pagination.page} จาก {pagination.totalPages})
                </span>
              )}
            </p>
          </div>
        )}

        {/* Bottom Spacing */}
        <div className="h-16 md:h-20"></div>
      </div>

      {/* Back to Top Button - แสดงเฉพาะใน mobile และเมื่ออยู่ในส่วนสินค้า */}
      {isInProductsSection && isMobileDevice() && (
        <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-gray-200 p-4 z-50 shadow-lg">
          <button
            onClick={goBackToProductTypes}
            className="w-full bg-gradient-to-r from-purple-500 to-blue-500 text-white py-4 px-6 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 hover:from-purple-600 hover:to-blue-600 active:scale-95 transition-all duration-200 shadow-lg"
          >
            <ChevronUpIcon className="w-7 h-7 animate-pulse" />
            <span>เลื่อนขึ้น</span>
            <ChevronUpIcon className="w-7 h-7 animate-pulse" />
          </button>
        </div>
      )}
    </div>
  );
}
