"use client"

import { useMemo, useState, useCallback } from "react"
import {
  useReactTable,
  ColumnDef,
  SortingState,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type Table,
  type Row,
} from "@tanstack/react-table"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardContent,
  CardFooter,
  CardAction,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import {
  Search,
  X,
  UserPlus,
  Filter,
  Menu,
  Eye,
} from "@/components/ui/icons"
import { toast } from "sonner"

export interface AdminDataGridProps<T> {
  data: T[]
  columns: ColumnDef<T, any>[]
  totalCount: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  enableSelection?: boolean
  selectedIds: string[]
  onSelectionChange: (ids: string[]) => void
  actions?: (props: { row: Row<T> }) => React.ReactNode
  className?: string
  loading?: boolean
  emptyMessage?: string
  showSearch?: boolean
  showAddButton?: boolean
  addButtonLabel?: string
  onAdd?: () => void
  filterOptions?: { label: string; value: string }[]
  currentFilter?: string
  onFilterChange?: (value: string) => void
}

export function AdminDataGrid<T>({
  data,
  columns,
  totalCount,
  page,
  pageSize,
  onPageChange,
  enableSelection = false,
  selectedIds,
  onSelectionChange,
  actions,
  className,
  loading = false,
  emptyMessage = "No records found",
  showSearch = true,
  showAddButton = false,
  addButtonLabel = "Add new",
  onAdd,
  filterOptions,
  currentFilter,
  onFilterChange,
}: AdminDataGridProps<T>) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<
    Record<string, boolean>
  >({})

  const pageIndex = page - 1

  const allColumns = useMemo<ColumnDef<T, any>[]>(() => [
    ...(enableSelection
      ? [
          {
            id: "selection",
            header: ({ table }: any) => (
              <Checkbox
                checked={
                  table.getIsAllPageRowsSelected() &&
                  table.getPage().length > 0
                }
                onCheckedChange={(checked: boolean) =>
                  table.toggleAllPageRowsSelected(checked)
                }
                aria-label="Select all"
              />
            ),
            cell: ({ row }: { row: Row<T> }) => (
              <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(checked: boolean) =>
                  row.toggleSelected(checked)
                }
                aria-label={`Select row ${row.index}`}
              />
            ),
            enableSorting: false,
            enableHiding: false,
            size: 40,
          },
        ]
      : []),
    ...columns,
    ...(actions
      ? [
          {
            id: "actions",
            header: "",
            cell: ({ row }: { row: Row<T> }) => (
              <ActionsMenu row={row} renderActions={actions as any} />
            ),
            enableSorting: false,
            enableHiding: false,
            size: 70,
          },
        ]
      : []),
  ], [columns, enableSelection, actions])

  // NOTE: data is already server-paginated (pages pass the current page's slice
  // plus totalCount). We intentionally do NOT wire getPaginationRowModel here —
  // that would double-paginate and produce zero rows on anything but page 1.
  // Pagination is driven externally via the page/pageSize/onPageChange props.
  const table = useReactTable({
    columns: allColumns,
    data,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    initialState: {
      sorting,
      columnVisibility,
    } as any,
    onPaginationChange: (updater: any) => {
      const next =
        typeof updater === "function"
          ? updater(table.state.pagination)
          : updater
      onPageChange(next.pageIndex + 1)
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    manualSorting: true,
    getRowId: (row: T, index: number) => {
      const rowAny = row as any
      return rowAny.id ?? index
    },
  }) as any

  const pageCount = Math.ceil(totalCount / pageSize)

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value)
  }

  const handleClearSearch = () => {
    setSearchQuery("")
  }

  const handleStatusChange = (checked: boolean, value: string) => {
    setSelectedStatuses((prev) =>
      checked ? [...prev, value] : prev.filter((v) => v !== value)
    )
  }

  const handleCopyId = useCallback((id: string) => {
    navigator.clipboard.writeText(id)
    toast.success("ID copied", { description: id })
  }, [])

  const renderStatusBadge = (value: string | undefined) => {
    if (!value) {
      return <span className="text-muted-foreground text-xs">-</span>
    }
    const v = String(value).toUpperCase()
    const variantMap: Record<string, string> = {
      ACTIVE: "success-outline",
      APPROVED: "success-outline",
      VERIFIED: "success-outline",
      PENDING_APPROVAL: "warning-outline",
      PENDING: "warning-outline",
      SUSPENDED: "destructive-outline",
      REJECTED: "destructive-outline",
      BLOCKED: "destructive-outline",
      INACTIVE: "info-outline",
    }
    const variant = variantMap[v] || "outline"
    const label = v
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
    return <Badge variant={variant as any}>{label}</Badge>
  }

  if (loading) {
    return (
      <Card className={cn("overflow-x-auto", className)}>
        <CardContent className="p-0">
          <div className="p-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-gray-50/80">
                  {allColumns
                    .filter((c) => columnVisibility[c.id as string] !== false)
                    .map((col) => (
                      <th
                        key={col.id}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted"
                      >
                        {typeof col.header === "string"
                          ? col.header
                          : String(col.id)}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse border-b border-border">
                    {allColumns
                      .filter((c) => columnVisibility[c.id as string] !== false)
                      .map((col) => (
                        <td key={col.id} className="px-4 py-3">
                          <div className="h-4 w-3/4 rounded bg-gray-200" />
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    )
  }

  const visibleColumns = allColumns.filter(
    (c) => columnVisibility[c.id as string] !== false
  )

  // TanStack v8 exposes contexts on Header objects (`header.getContext()`), not
  // on Column. Function-valued headers (e.g. the select-all checkbox) read
  // `table` from this context, so build a real one per column id — passing `{}`
  // left `table` undefined and crashed the render.
  const headerContextById: Record<string, any> = {}
  for (const headerGroup of table.getHeaderGroups()) {
    for (const header of headerGroup.headers) {
      headerContextById[header.column.id] = header.getContext()
    }
  }

  return (
    <Card className={cn("overflow-x-auto", className)}>
      <CardHeader className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {showSearch && (
            <InputGroup className="w-48">
              <InputGroupAddon align="inline-start">
                <Search className="shrink-0" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Search..."
                value={searchQuery}
                onChange={handleSearchChange}
              />
              {searchQuery.length > 0 && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          )}
          {filterOptions && filterOptions.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Filter className="shrink-0" />
                  {currentFilter || "Filters"}
                  {selectedStatuses.length > 0 && (
                    <Badge size="sm" variant="outline">
                      {selectedStatuses.length}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-3" align="start">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-muted mb-2">
                    Status filter
                  </div>
                  <div className="space-y-2">
                    {filterOptions.map((opt) => (
                      <div
                        key={opt.value}
                        className="flex items-center gap-2"
                      >
                        <Checkbox
                          id={opt.value}
                          checked={selectedStatuses.includes(opt.value)}
                          onCheckedChange={(checked: boolean) =>
                            handleStatusChange(checked, opt.value)
                          }
                        />
                        <Label htmlFor={opt.value} className="text-sm">
                          {opt.label}
                        </Label>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 flex justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedStatuses([])
                        onFilterChange?.("")
                      }}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
          {showAddButton && onAdd && (
            <CardAction>
              <Button onClick={onAdd}>
                <UserPlus className="shrink-0" />
                {addButtonLabel}
              </Button>
            </CardAction>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-gray-50/80 sticky top-0 z-10">
                {visibleColumns.map((col: any) => {
                  const Header = col.header
                  const enableSorting = col.enableSorting !== false
                  return (
                    <th
                      key={col.id}
                      className={cn(
                        "px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted",
                        enableSorting
                          ? "cursor-pointer select-none hover:bg-gray-100/50"
                          : "",
                        (col.meta as any)?.headerClassName
                      )}
                      onClick={
                        enableSorting && col.accessorKey
                          ? () => {
                              const colInstance =
                                table.getColumn(col.id as string)
                              const isDesc =
                                colInstance?.getIsSorted() === "desc"
                              colInstance?.toggleSorting(
                                isDesc ? undefined : true
                              )
                            }
                          : undefined
                      }
                    >
                      {typeof Header === "string" ? (
                        <div className="flex items-center gap-1">
                          {Header}
                          {enableSorting && (
                            <span className="ml-1 text-[10px]">
                              {table.getColumn(col.id as string)?.getIsSorted() ===
                                "asc"
                                ? "▲"
                                : table.getColumn(col.id as string)?.getIsSorted() ===
                                  "desc"
                                ? "▼"
                                : ""}
                            </span>
                          )}
                        </div>
                      ) : (
                        flexRender(
                          Header,
                          headerContextById[col.id as string] ?? {}
                        )
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length}
                    className="px-4 py-16 text-center text-muted"
                  >
                    <div className="flex flex-col items-center">
                      <Eye className="mb-2 opacity-30" size={32} />
                      <p className="text-sm">{emptyMessage}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row: any) => {
                  const rowAny = row.original as any
                  const isSelected = selectedIds.includes(rowAny.id)
                  // Same as headers: cell renderers read `row`/`getValue` from the
                  // Cell context (`cell.getContext()`), not Row. Passing `{}`
                  // left `row` undefined and crashed on `row.original`.
                  const cellContextById: Record<string, any> = {}
                  for (const cell of row.getVisibleCells()) {
                    cellContextById[cell.column.id] = cell.getContext()
                  }
                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        "transition-colors hover:bg-gray-50/50",
                        isSelected && "bg-primary/5",
                        "cursor-pointer"
                      )}
                      onClick={(e: React.MouseEvent) => {
                        if (
                          e.target instanceof HTMLInputElement ||
                          (e.target as HTMLElement).closest(
                            "[role='menuitem'], button, a, input, select"
                          )
                        ) {
                          return
                        }
                      }}
                    >
                      {visibleColumns.map((col: any) => {
                        if (col.id === "selection") {
                          return (
                            <td
                              key={col.id}
                              className="w-10 px-2 py-3 text-center"
                              onClick={(ev) => ev.stopPropagation()}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(checked: boolean) => {
                                  onSelectionChange(
                                    checked
                                      ? [...selectedIds, rowAny.id]
                                      : selectedIds.filter(
                                          (id) => id !== rowAny.id
                                        )
                                  )
                                }}
                                className="h-4 w-4"
                              />
                            </td>
                          )
                        }
                        if (col.id === "actions") {
                          return (
                            <td
                              key={col.id}
                              className="px-4 py-3 text-right"
                              onClick={(ev) => ev.stopPropagation()}
                            >
                              <ActionsMenu
                                row={row}
                                renderActions={actions as any}
                              />
                            </td>
                          )
                        }
                        const Cell = col.cell
                        return (
                          <td
                            key={col.id}
                            className={cn(
                              "px-4 py-3",
                              (col.meta as any)?.cellClassName
                            )}
                            onClick={(ev) => ev.stopPropagation()}
                          >
                            {Cell
                              ? flexRender(
                                  Cell,
                                  cellContextById[col.id as string] ?? { row, table }
                                )
                              : col.accessorKey
                              ? String(
                                  rowAny[
                                    col.accessorKey as string
                                  ]
                                )
                              : null}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
      <CardFooter className="border-none bg-transparent px-3.5 py-2 flex items-center justify-between">
        <div className="text-xs text-muted">
          Showing{" "}
          <span className="font-medium">
            {Math.min(pageIndex * pageSize + 1, totalCount)} –{" "}
            {Math.min(pageIndex * pageSize + pageSize, totalCount)}
          </span>{" "}
          of {totalCount}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount || pageCount === 0}
            onClick={() => onPageChange(Math.min(pageCount, page + 1))}
          >
            Next
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

function ActionsMenu<T>({
  row,
  renderActions,
}: {
  row: Row<T>
  renderActions: (props: { row: Row<T> }) => React.ReactNode
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className="size-7" size="icon" variant="ghost" aria-label="More actions">
          <Menu className="shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-40 p-1" align="start">
        {renderActions({ row })}
      </PopoverContent>
    </Popover>
  )
}
