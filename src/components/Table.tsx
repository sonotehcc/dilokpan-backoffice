import { useState, useCallback, useEffect, useRef } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface TableData {
  [key: string]: any;
}

interface TableHeader {
  key: string;
  label: string;
  hideOnMobile?: boolean;
  searchable?: boolean;
}

interface TableProps {
  headers: (string | TableHeader)[];
  data: TableData[];
  itemsPerPage?: number;
  actions?: (item: TableData, index: number) => React.ReactNode;
  mobileCard?: boolean;
  // API Search props
  totalItems?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  // Drag and Drop props
  enableDragDrop?: boolean;
  onReorder?: (reorderedData: TableData[]) => void;
  dragHandle?: boolean; // Show drag handle icon
}

// Sortable Row Component for Desktop Table
const SortableTableRow = ({ 
  item, 
  index, 
  headers, 
  getHeaderInfo, 
  actions, 
  startIndex, 
  dragHandle = false 
}: {
  item: TableData;
  index: number;
  headers: (string | TableHeader)[];
  getHeaderInfo: (header: string | TableHeader) => any;
  actions?: (item: TableData, index: number) => React.ReactNode;
  startIndex: number;
  dragHandle?: boolean;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id || index });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };

  return (
    <tr 
      ref={setNodeRef} 
      style={style}
      className={`hover:bg-gray-50 transition-all duration-200 ${
        isDragging ? 'bg-purple-50 shadow-xl z-20 ring-2 ring-purple-300 scale-105' : ''
      }`}
    >
      {dragHandle && (
        <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-400 w-10">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-2 hover:text-purple-600 transition-colors rounded-lg hover:bg-purple-50 touch-manipulation"
            title="ลากเพื่อเปลี่ยนตำแหน่ง"
          >
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 2zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 14zm6-8a2 2 0 1 1-.001-4.001A2 2 0 0 1 13 6zm0 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 14z"/>
            </svg>
          </div>
        </td>
      )}
      {headers.map((header, headerIndex) => {
        const { key, hideOnMobile } = getHeaderInfo(header);
        return (
          <td 
            key={headerIndex} 
            className={`px-4 sm:px-6 py-4 text-sm text-gray-900 max-w-xs ${
              hideOnMobile ? 'hidden lg:table-cell' : ''
            }`}
            {...(!dragHandle ? attributes : {})}
            {...(!dragHandle ? listeners : {})}
          >
            <div className="truncate" title={typeof item[key] === 'string' ? item[key] : ''}>
              {item[key] || '-'}
            </div>
          </td>
        );
      })}
      {actions && (
        <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
          {actions(item, startIndex + index)}
        </td>
      )}
    </tr>
  );
};

// Sortable Card Component for Mobile - Enhanced
const SortableMobileCard = ({ 
  item, 
  index, 
  headers, 
  getHeaderInfo, 
  actions, 
  startIndex, 
  dragHandle = false 
}: {
  item: TableData;
  index: number;
  headers: (string | TableHeader)[];
  getHeaderInfo: (header: string | TableHeader) => any;
  actions?: (item: TableData, index: number) => React.ReactNode;
  startIndex: number;
  dragHandle?: boolean;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id || index });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={`bg-white border border-gray-200 rounded-xl p-4 shadow-sm transition-all duration-200 hover:shadow-md touch-manipulation ${
        isDragging ? 'shadow-2xl ring-2 ring-purple-300 bg-purple-50 scale-105 z-20' : ''
      }`}
      {...(!dragHandle ? attributes : {})}
      {...(!dragHandle ? listeners : {})}
    >
      {dragHandle && (
        <div className="flex justify-center mb-4 pb-3 border-b border-gray-100">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-3 text-gray-400 hover:text-purple-600 transition-colors rounded-xl hover:bg-purple-50 touch-manipulation"
            title="ลากเพื่อเปลี่ยนตำแหน่ง"
          >
            <svg className="w-6 h-6" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 2zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 14zm6-8a2 2 0 1 1-.001-4.001A2 2 0 0 1 13 6zm0 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 14z"/>
            </svg>
          </div>
        </div>
      )}
      
      <div className="space-y-3">
        {headers.map((header, headerIndex) => {
          const { key, label, hideOnMobile } = getHeaderInfo(header);
          if (hideOnMobile) return null;
          
          return (
            <div key={headerIndex} className="flex flex-col sm:flex-row sm:justify-between sm:items-start py-2 border-b border-gray-50 last:border-b-0 gap-1">
              <span className="text-sm font-semibold text-gray-700 flex-shrink-0">
                {label}
              </span>
              <div className="text-sm text-gray-900 sm:text-right sm:flex-1 break-words">
                {item[key] || <span className="text-gray-400">-</span>}
              </div>
            </div>
          );
        })}
      </div>
      
      {actions && (
        <div className="pt-4 mt-4 border-t border-gray-100">
          <div className="flex flex-col sm:flex-row justify-end gap-2">
            {actions(item, startIndex + index)}
          </div>
        </div>
      )}
    </div>
  );
};

export default function Table({ 
  headers, 
  data, 
  itemsPerPage = 10,
  actions,
  mobileCard = true,
  totalItems,
  currentPage: externalCurrentPage,
  onPageChange,
  enableDragDrop = false,
  onReorder,
  dragHandle = false
}: TableProps) {
  const [internalCurrentPage, setInternalCurrentPage] = useState(1);
  const [localData, setLocalData] = useState(data);
  
  // Update local data when prop data changes
  useEffect(() => {
    setLocalData(data);
  }, [data]);
  
  // ใช้ currentPage จาก props หรือ internal state
  const currentPage = externalCurrentPage !== undefined ? externalCurrentPage : internalCurrentPage;
  
  // ถ้ามี API pagination ให้ใช้ totalItems จาก API, ไม่งั้นใช้ข้อมูลปัจจุบัน
  const totalPages = totalItems ? Math.ceil(totalItems / itemsPerPage) : Math.ceil(localData.length / itemsPerPage);
  
  // ถ้าไม่มี API pagination ให้คำนวณข้อมูลแบบเดิม
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentData = totalItems ? localData : localData.slice(startIndex, endIndex);

  // Enhanced Drag and Drop sensors for mobile
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement before dragging starts
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Helper function to get header key and label
  const getHeaderInfo = useCallback((header: string | TableHeader) => {
    if (typeof header === 'string') {
      return { key: header, label: header, hideOnMobile: false, searchable: true };
    }
    return { hideOnMobile: false, searchable: true, ...header };
  }, []);

  // Handle drag end with feedback
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const oldIndex = currentData.findIndex((item) => (item.id || currentData.indexOf(item)) === active.id);
      const newIndex = currentData.findIndex((item) => (item.id || currentData.indexOf(item)) === over?.id);
      
      if (totalItems) {
        // API pagination - reorder current page data
        const reorderedCurrentData = arrayMove(currentData, oldIndex, newIndex);
        if (onReorder) {
          onReorder(reorderedCurrentData);
        }
      } else {
        // Local pagination - reorder all data
        const fullOldIndex = startIndex + oldIndex;
        const fullNewIndex = startIndex + newIndex;
        const reorderedData = arrayMove(localData, fullOldIndex, fullNewIndex);
        setLocalData(reorderedData);
        if (onReorder) {
          onReorder(reorderedData);
        }
      }
    }
  }, [currentData, localData, startIndex, totalItems, onReorder]);

  // Page navigation functions
  const goToPage = useCallback((page: number) => {
    if (onPageChange) {
      onPageChange(page);
    } else {
      setInternalCurrentPage(page);
    }
  }, [onPageChange]);
  
  const goToPrevious = useCallback(() => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  }, [currentPage, goToPage]);
  
  const goToNext = useCallback(() => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1);
    }
  }, [currentPage, totalPages, goToPage]);

  // Mobile Card View - Enhanced
  const MobileCardView = useCallback(() => {
    const content = (
      <div className="space-y-3 p-3 md:hidden">
        {/* Loading skeleton for mobile */}
        {currentData.length === 0 && (
          <div className="text-center py-16">
            <div className="flex flex-col items-center">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-lg font-semibold text-gray-900 mb-2">ไม่มีข้อมูล</p>
              <p className="text-sm text-gray-500 text-center max-w-sm">
                ยังไม่มีข้อมูลในส่วนนี้ กรุณาเพิ่มข้อมูลใหม่
              </p>
            </div>
          </div>
        )}
        
        {currentData.map((item, index) => {
          const key = `${item.id || index}-mobile`;
          
          if (enableDragDrop) {
            return (
              <SortableMobileCard
                key={key}
                item={item}
                index={index}
                headers={headers}
                getHeaderInfo={getHeaderInfo}
                actions={actions}
                startIndex={startIndex}
                dragHandle={dragHandle}
              />
            );
          }
          
          return (
            <div key={key} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow duration-200">
              <div className="space-y-3">
                {headers.map((header, headerIndex) => {
                  const { key, label, hideOnMobile } = getHeaderInfo(header);
                  if (hideOnMobile) return null;
                  
                  return (
                    <div key={headerIndex} className="flex flex-col sm:flex-row sm:justify-between sm:items-start py-2 border-b border-gray-50 last:border-b-0 gap-1">
                      <span className="text-sm font-semibold text-gray-700 flex-shrink-0">
                        {label}
                      </span>
                      <div className="text-sm text-gray-900 sm:text-right sm:flex-1 break-words">
                        {item[key] || <span className="text-gray-400">-</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {actions && (
                <div className="pt-4 mt-4 border-t border-gray-100">
                  <div className="flex flex-col sm:flex-row justify-end gap-2">
                    {actions(item, startIndex + index)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );

    if (enableDragDrop && currentData.length > 0) {
      return (
        <SortableContext 
          items={currentData.map((item, index) => item.id || index)} 
          strategy={verticalListSortingStrategy}
        >
          {content}
        </SortableContext>
      );
    }

    return content;
  }, [currentData, headers, getHeaderInfo, actions, startIndex, enableDragDrop, dragHandle]);

  // Desktop Table View
  const DesktopTableView = useCallback(() => {
    const tableContent = (
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {dragHandle && enableDragDrop && (
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                  <div className="flex items-center justify-center">
                    <svg className="w-4 h-4 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M7 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 2zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 14zm6-8a2 2 0 1 1-.001-4.001A2 2 0 0 1 13 6zm0 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 14z"/>
                    </svg>
                  </div>
                </th>
              )}
              {headers.map((header, index) => {
                const { label, hideOnMobile } = getHeaderInfo(header);
                return (
                  <th
                    key={index}
                    className={`px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                      hideOnMobile ? 'hidden lg:table-cell' : ''
                    }`}
                  >
                    {label}
                  </th>
                );
              })}
              {actions && (
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  จัดการ
                </th>
              )}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentData.map((item, index) => {
              const key = `${item.id || index}-desktop`;
              
              if (enableDragDrop) {
                return (
                  <SortableTableRow
                    key={key}
                    item={item}
                    index={index}
                    headers={headers}
                    getHeaderInfo={getHeaderInfo}
                    actions={actions}
                    startIndex={startIndex}
                    dragHandle={dragHandle}
                  />
                );
              }
              
              return (
                <tr key={key} className="hover:bg-gray-50 transition-colors duration-200">
                  {headers.map((header, headerIndex) => {
                    const { key: headerKey, hideOnMobile } = getHeaderInfo(header);
                    return (
                      <td 
                        key={headerIndex} 
                        className={`px-4 sm:px-6 py-4 text-sm text-gray-900 max-w-xs ${
                          hideOnMobile ? 'hidden lg:table-cell' : ''
                        }`}
                      >
                        <div className="truncate" title={typeof item[headerKey] === 'string' ? item[headerKey] : ''}>
                          {item[headerKey] || '-'}
                        </div>
                      </td>
                    );
                  })}
                  {actions && (
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {actions(item, startIndex + index)}
                    </td>
                  )}
                </tr>
              );
            })}
            
            {/* Desktop Empty state */}
            {currentData.length === 0 && (
              <tr>
                <td 
                  colSpan={headers.length + (actions ? 1 : 0) + (dragHandle && enableDragDrop ? 1 : 0)} 
                  className="px-6 py-16 text-center"
                >
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <p className="text-lg font-semibold text-gray-900 mb-2">ไม่มีข้อมูล</p>
                    <p className="text-sm text-gray-500">ยังไม่มีข้อมูลในตารางนี้</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );

    if (enableDragDrop && currentData.length > 0) {
      return (
        <SortableContext 
          items={currentData.map((item, index) => item.id || index)} 
          strategy={verticalListSortingStrategy}
        >
          {tableContent}
        </SortableContext>
      );
    }

    return tableContent;
  }, [currentData, headers, getHeaderInfo, actions, startIndex, enableDragDrop, dragHandle]);

  // Mobile Pagination - Enhanced for mobile usage
  const MobilePagination = useCallback(() => (
    <div className="md:hidden bg-white px-3 py-4 border-t border-gray-200">
      {/* Page info - More compact */}
      <div className="text-center text-sm text-gray-600 mb-3">
        หน้า <span className="font-semibold text-purple-600">{currentPage}</span> / <span className="font-semibold">{totalPages}</span>
        <span className="block text-xs text-gray-500 mt-1">
          ({Math.min(startIndex + itemsPerPage, totalItems || localData.length)} จาก {totalItems || localData.length} รายการ)
        </span>
      </div>
      
      {/* Navigation buttons - Larger touch targets */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={goToPrevious}
          disabled={currentPage === 1}
          className="flex items-center justify-center px-4 py-3 min-w-[100px] border border-gray-300 text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors touch-manipulation"
          type="button"
        >
          <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          ก่อนหน้า
        </button>
        
        {/* Quick page jump for mobile */}
        {totalPages > 2 && (
          <div className="flex items-center gap-1">
            {currentPage > 1 && (
              <button
                onClick={() => goToPage(1)}
                className="w-10 h-10 flex items-center justify-center text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 transition-colors touch-manipulation"
                type="button"
              >
                1
              </button>
            )}
            
            {currentPage > 3 && (
              <span className="text-gray-400 px-1">...</span>
            )}
            
            {currentPage > 2 && currentPage < totalPages && (
              <button
                className="w-10 h-10 flex items-center justify-center text-sm border-2 border-purple-500 rounded-lg bg-purple-50 text-purple-600 font-semibold touch-manipulation"
                type="button"
              >
                {currentPage}
              </button>
            )}
            
            {currentPage < totalPages - 2 && (
              <span className="text-gray-400 px-1">...</span>
            )}
            
            {currentPage < totalPages && (
              <button
                onClick={() => goToPage(totalPages)}
                className="w-10 h-10 flex items-center justify-center text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 transition-colors touch-manipulation"
                type="button"
              >
                {totalPages}
              </button>
            )}
          </div>
        )}
        
        <button
          onClick={goToNext}
          disabled={currentPage === totalPages}
          className="flex items-center justify-center px-4 py-3 min-w-[100px] border border-gray-300 text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors touch-manipulation"
          type="button"
        >
          ถัดไป
          <svg className="w-4 h-4 ml-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  ), [currentPage, totalPages, goToPrevious, goToNext, goToPage, startIndex, itemsPerPage, totalItems, localData.length]);

  // Desktop Pagination
  const DesktopPagination = useCallback(() => (
    <div className="hidden md:block bg-white px-4 py-3 border-t border-gray-200 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-700">
            แสดง{' '}
            <span className="font-medium">{startIndex + 1}</span> ถึง{' '}
            <span className="font-medium">{Math.min(startIndex + itemsPerPage, totalItems || localData.length)}</span> จาก{' '}
            <span className="font-medium">{totalItems || localData.length}</span> รายการ
          </p>
        </div>
        
        <div>
          <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
            {/* Previous button */}
            <button
              onClick={goToPrevious}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              type="button"
            >
              <span className="sr-only">Previous</span>
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </button>
            
            {/* Page numbers */}
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let page;
              if (totalPages <= 5) {
                page = i + 1;
              } else if (currentPage <= 3) {
                page = i + 1;
              } else if (currentPage >= totalPages - 2) {
                page = totalPages - 4 + i;
              } else {
                page = currentPage - 2 + i;
              }
              
              return (
                <button
                  key={page}
                  onClick={() => goToPage(page)}
                  className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium transition-colors ${
                    page === currentPage
                      ? 'z-10 bg-purple-50 border-purple-500 text-purple-600'
                      : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                  }`}
                  type="button"
                >
                  {page}
                </button>
              );
            })}
            
            {/* Next button */}
            <button
              onClick={goToNext}
              disabled={currentPage === totalPages}
              className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              type="button"
            >
              <span className="sr-only">Next</span>
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
            </button>
          </nav>
        </div>
      </div>
    </div>
  ), [startIndex, itemsPerPage, totalItems, localData.length, goToPrevious, currentPage, totalPages, goToPage, goToNext]);

  const TableWrapper = ({ children }: { children: React.ReactNode }) => {
    if (enableDragDrop) {
      return (
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          {children}
        </DndContext>
      );
    }
    return <>{children}</>;
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <TableWrapper>
        {/* Drag & Drop Instructions for mobile */}
        {enableDragDrop && currentData.length > 0 && (
          <div className="bg-purple-50 border-b border-purple-100 px-3 py-2 md:px-4 md:py-3">
            <div className="flex items-center gap-2 text-sm text-purple-700">
              <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path d="M7 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 2zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 7 14zm6-8a2 2 0 1 1-.001-4.001A2 2 0 0 1 13 6zm0 2a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 8zm0 6a2 2 0 1 1 .001 4.001A2 2 0 0 1 13 14z"/>
              </svg>
              <span className="font-medium md:hidden">ลากการ์ดเพื่อเปลี่ยนลำดับ</span>
              <span className="font-medium hidden md:inline">ลากแถวเพื่อเปลี่ยนลำดับ</span>
            </div>
          </div>
        )}
        
        {/* Mobile Card View or Desktop Table View */}
        {mobileCard ? <MobileCardView /> : null}
        <DesktopTableView />
      </TableWrapper>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <>
          <MobilePagination />
          <DesktopPagination />
        </>
      )}
    </div>
  );
}