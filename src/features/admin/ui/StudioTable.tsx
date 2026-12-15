'use client'

import { ScrollArea } from '@mantine/core'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table'

export function StudioTable<Row extends { id: string }>({ rows, columns, selectedId, checkedIds, onSelect, className, sorting }: {
  rows: Row[]
  columns: ColumnDef<Row>[]
  selectedId?: string | null
  checkedIds?: ReadonlySet<string>
  onSelect?: (id: string) => void
  className?: string
  sorting?: SortingState
}) {
  const table = useReactTable({
    data: rows, columns, getRowId: row => row.id, getCoreRowModel: getCoreRowModel(),
    manualSorting: true, state: sorting ? { sorting } : undefined,
  })
  return <ScrollArea type="auto" scrollbars="x" className={`min-w-0 border border-white/10 ${className ?? ''}`}>
    <table className="w-full border-collapse text-left">
      <thead className="bg-white/[0.04] text-[10px] font-bold uppercase tracking-wider text-white/65">
        {table.getHeaderGroups().map(group => <tr key={group.id}>
          {group.headers.map(header => <th key={header.id} scope="col"
            className={`px-2 py-3 first:pl-4 ${header.column.id === 'viewCount' ? 'text-right' : ''}`}
            aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined}>
            {flexRender(header.column.columnDef.header, header.getContext())}
          </th>)}
        </tr>)}
      </thead>
      <tbody>
        {table.getRowModel().rows.map(row => <tr key={row.id} onClick={() => onSelect?.(row.id)}
          className={`border-t border-white/[0.07] ${onSelect ? 'cursor-pointer hover:bg-white/[0.03]' : ''} ${selectedId === row.id || checkedIds?.has(row.id) ? 'bg-[var(--studio-action-muted)]' : ''}`}>
          {row.getVisibleCells().map(cell => <td key={cell.id}
            className={`px-2 py-3 first:pl-4 last:pr-3 ${cell.column.id === 'viewCount' ? 'text-right' : ''}`}>
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>)}
        </tr>)}
      </tbody>
    </table>
  </ScrollArea>
}
