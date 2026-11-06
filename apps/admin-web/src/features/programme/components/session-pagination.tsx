'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface SessionPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
}

export function SessionPagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
}: SessionPaginationProps) {
  if (total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-zinc-200 text-xs text-zinc-600">
      <div>
        Showing <span className="font-semibold text-zinc-900">{start}</span> to{' '}
        <span className="font-semibold text-zinc-900">{end}</span> of{' '}
        <span className="font-semibold text-zinc-900">{total}</span> sessions
      </div>

      <div className="flex items-center gap-4">
        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span>Per page:</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="px-2 py-1 bg-white border border-zinc-300 rounded text-xs text-zinc-800"
              aria-label="Sessions per page"
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="p-1 rounded border border-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-100"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 py-1 font-medium text-zinc-900">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="p-1 rounded border border-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-100"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

