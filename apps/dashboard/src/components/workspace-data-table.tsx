"use client";

import { useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { RiArrowDownLine, RiArrowUpDownLine, RiArrowUpLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function WorkspaceDataTable<TData extends object>({
  ariaLabel, columns, data, emptyMessage, itemLabel, getRowId, toolbar,
  pageSize = 8, minTableWidth = "min-w-[760px]", columnWidths = {}, onRowClick,
}: {
  ariaLabel: string;
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  emptyMessage: string;
  itemLabel: string;
  getRowId: (row: TData) => string;
  onRowClick?: (row: TData) => void;
  toolbar?: ReactNode;
  pageSize?: number;
  minTableWidth?: string;
  columnWidths?: Record<string, string>;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data, columns, getRowId, enableMultiSort: false,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  const rows = table.getRowModel().rows;
  const totalPages = table.getPageCount();

  return (
    <section className="flex min-w-0 flex-col overflow-hidden border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3">
        <span className="text-xs font-medium">{data.length.toLocaleString()} {itemLabel}{data.length === 1 ? "" : "s"}</span>
        {toolbar && <div className="flex min-w-0 flex-wrap items-center gap-2">{toolbar}</div>}
      </div>
      {rows.length === 0 ? (
        <Empty className="min-h-28">
          <EmptyHeader><EmptyDescription>{emptyMessage}</EmptyDescription></EmptyHeader>
        </Empty>
      ) : <Table aria-label={ariaLabel} className={minTableWidth}>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const direction = header.column.getIsSorted();
                const SortIcon = direction === "asc" ? RiArrowUpLine : direction === "desc" ? RiArrowDownLine : RiArrowUpDownLine;
                const label = flexRender(header.column.columnDef.header, header.getContext());
                return (
                  <TableHead key={header.id} colSpan={header.colSpan} scope="col" className={columnWidths[header.column.id]}
                    aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}>
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <Button variant="ghost" size="xs" onClick={header.column.getToggleSortingHandler()}>
                        {label}<SortIcon data-icon="inline-end" aria-hidden />
                      </Button>
                    ) : label}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              className={onRowClick ? "cursor-pointer hover:bg-muted/50" : undefined}
              onClick={(event) => {
                if (!onRowClick) return;
                const target = event.target;
                if (target instanceof Element && target.closest("a, button, input, select, textarea, [role='button']")) return;
                onRowClick(row.original);
              }}
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={cn(columnWidths[cell.column.id], "py-2.5")}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>}
      {rows.length > 0 && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3">
          {totalPages > 1 && (
            <nav aria-label={`${ariaLabel} pagination`} className="ms-auto flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>Previous</Button>
              <span className="text-xs text-muted-foreground" aria-live="polite">{pagination.pageIndex + 1} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Next</Button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
