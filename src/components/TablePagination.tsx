import React, { useState, useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type PageSizeOption = 20 | 50 | 100;
export const PAGE_SIZE_OPTIONS: PageSizeOption[] = [20, 50, 100];

export interface PaginationResult<T> {
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  pageSize: PageSizeOption;
  setPageSize: (size: PageSizeOption) => void;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  paginatedItems: T[];
}

/**
 * Shared pagination hook for any client-side filtered/sorted array.
 * Automatically resets to page 1 when filters/search/sort change and clamps out-of-range pages.
 */
export function usePagination<TList extends readonly any[] = any[]>(
  items: TList,
  resetDeps: ReadonlyArray<any> = [],
  defaultPageSize: PageSizeOption = 20
): PaginationResult<TList[number]> {
  type Item = TList[number];
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSizeState] = useState<PageSizeOption>(defaultPageSize);

  const resetKey = useMemo(
    () => resetDeps.map((d) => (typeof d === "object" ? JSON.stringify(d) : String(d))).join("|"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    resetDeps
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [resetKey, pageSize]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const setPageSize = (size: PageSizeOption) => {
    setPageSizeState(size);
    setCurrentPage(1);
  };

  return {
    currentPage: safePage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    paginatedItems,
  };
}

export interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: PageSizeOption;
  startIndex: number;
  endIndex: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
  itemLabel?: string;
  className?: string;
}

/**
 * Clean, high-density SaaS pagination footer bar with 20 / 50 / 100 selector and windowed page jumps.
 */
export const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  itemLabel = "records",
  className = "",
}) => {
  const pageNumbers = useMemo(() => {
    const pages: Array<number | "ellipsis-start" | "ellipsis-end"> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1);
    if (currentPage > 3) {
      pages.push("ellipsis-start");
    }

    const windowStart = Math.max(2, currentPage - 1);
    const windowEnd = Math.min(totalPages - 1, currentPage + 1);
    for (let i = windowStart; i <= windowEnd; i++) {
      pages.push(i);
    }

    if (currentPage < totalPages - 2) {
      pages.push("ellipsis-end");
    }
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  if (totalItems <= 0) return null;

  return (
    <div
      className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3 border-t border-neutral-200 bg-neutral-50/70 text-xs ${className}`}
    >
      {/* Left Zone: Range Summary & Page Size Selector */}
      <div className="flex flex-wrap items-center gap-3 text-neutral-600">
        <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
          Showing{" "}
          <span className="font-semibold text-neutral-900">
            {startIndex + 1}&ndash;{endIndex}
          </span>{" "}
          of <span className="font-semibold text-neutral-900">{totalItems}</span> {itemLabel}
        </span>

        <span className="text-neutral-300 hidden sm:inline" aria-hidden="true">
          &middot;
        </span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
          <span className="text-neutral-500">Rows:</span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-200/70 border border-neutral-200">
            {PAGE_SIZE_OPTIONS.map((opt) => {
              const active = pageSize === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onPageSizeChange(opt)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-md font-mono tabular-nums font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-neutral-900 shadow-2xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Zone: Page Navigation */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1 self-end sm:self-auto">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none text-neutral-700 font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((entry) => {
              if (entry === "ellipsis-start" || entry === "ellipsis-end") {
                return (
                  <span
                    key={entry}
                    className="px-1.5 text-neutral-400 font-mono select-none"
                  >
                    &hellip;
                  </span>
                );
              }
              const isCurrent = entry === currentPage;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => onPageChange(entry)}
                  className={`min-w-[36px] min-h-[36px] px-2 py-1.5 rounded-lg font-mono tabular-nums font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? "bg-neutral-900 text-white border border-neutral-900"
                      : "bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                  }`}
                >
                  {entry}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none text-neutral-700 font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
