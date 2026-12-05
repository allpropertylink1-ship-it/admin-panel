"use client"

import { useMemo, useState, useCallback } from "react"
import {
  useTable,
  type PaginationState,
  type RowData,
  type SortingState,
} from "@tanstack/react-table"
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
} from "@/components/reui/data-grid/data-grid"
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header"
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination"
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area"
import {
  DataGridTable,
  DataGridTableRowSelect,
  DataGridTableRowSelectAll,
} from "@/components/reui/data-grid/data-grid-table"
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
import {
  Search,
  X,
  UserPlus,
  Filter,
  Menu,
  Eye,
} from "@/components/ui/icons"
import { toast } from "sonner"

type LegacyColumn<T> = {
  id?: string
  accessorKey?: string
  header?: unknown
  cell?: (ctx: any) => React.ReactNode
  enableSorting?: boolean
  enableHiding?: boolean
  size?: number
  meta?: Record<string, unknown>
}

export interface ReUIDataGridProps<T extends RowData> {
  data: T[]
  columns: LegacyColumn<T>[]
  totalCount: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  enableSelection?: boolean
  selectedIds: string[]
  onSelectionChange: (ids: string[]) => void
  actions?: (props: { row: any }) => React.ReactNode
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

export function ReUIDataGrid<T extends RowData>({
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
}: ReUIDataGridProps<T>) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<
    Record<string, boolean>
  >({})

  const pagination: PaginationState = {
    pageIndex: Math.max(0, page - 1),
    pageSize,
  }
  const pageCount = Math.ceil(totalCount / pageSize)

  const rowSelection = useMemo(
    () =>
      Object.fromEntries(
        selectedIds.map((id) => [String(id), true])
      ) as Record<string, boolean>,
    [selectedIds]
  )

  const gridColumns = useMemo(() => {
    const cols: any[] = []

    if (enableSelection) {
      cols.push({
        id: "select",
        header: () => <DataGridTableRowSelectAll />,
        cell: ({ row }: any) => <DataGridTableRowSelect row={row} />,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        size: 35,
      })
    }

    for (const col of columns) {
      const id = col.id || col.accessorKey || ""
      const header = col.header

      cols.push({
        id,
        accessorKey: col.accessorKey,
        header:
          typeof header === "string"
            ? ({ column }: any) => (
                <DataGridColumnHeader
                  title={header}
                  column={column}
                  visibility
                />
              )
            : header,
        cell:
          typeof col.cell === "function"
            ? (ctx: any) => col.cell!(ctx)
            : col.accessorKey
              ? (ctx: any) => {
                  const value = ctx.row.original?.[col.accessorKey!]
                  return value == null ? null : String(value)
                }
              : undefined,
        enableSorting: col.enableSorting,
        enableHiding: col.enableHiding,
        size: col.size,
        meta: col.meta,
      })
    }

    if (actions) {
      cols.push({
        id: "actions",
        header: "",
        cell: ({ row }: any) => (
          <ActionsMenu row={row} renderActions={actions} />
        ),
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        size: 60,
      })
    }

    return cols
  }, [columns, enableSelection, actions])

  const table = useTable({
    features: dataGridFeatures,
    columns: gridColumns,
    data,
    pageCount,
    manualPagination: true,
    manualSorting: true,
    getRowId: (row: T, index: number) => {
      const rowAny = row as any
      return String(rowAny.id ?? rowAny._id ?? index)
    },
    state: {
      pagination,
      sorting,
      columnVisibility,
      rowSelection,
    },
    onPaginationChange: (updater: any) => {
      const next =
        typeof updater === "function" ? updater(pagination) : updater
      if (next.pageIndex !== pagination.pageIndex) {
        onPageChange(next.pageIndex + 1)
      }
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater: any) => {
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater
      onSelectionChange(
        Object.keys(next).filter((key) => next[key])
      )
    },
  } as any)

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value)
  }

  const handleStatusChange = (checked: boolean, value: string) => {
    setSelectedStatuses((prev) =>
      checked ? [...prev, value] : prev.filter((v) => v !== value)
    )
  }

  return (
    <DataGrid
      table={table as any}
      recordCount={totalCount}
      isLoading={loading}
      emptyMessage={emptyMessage}
      className={className}
    >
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
                      onClick={() => setSearchQuery("")}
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
          <DataGridContainer>
            <DataGridScrollArea>
              <DataGridTable />
            </DataGridScrollArea>
          </DataGridContainer>
        </CardContent>
        <CardFooter className="border-none bg-transparent px-3.5 py-2">
          <DataGridPagination sizes={[pageSize]} />
        </CardFooter>
      </Card>
    </DataGrid>
  )
}

function ActionsMenu({
  row,
  renderActions,
}: {
  row: any
  renderActions: (props: { row: any }) => React.ReactNode
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          className="size-7"
          size="icon"
          variant="ghost"
          aria-label="More actions"
        >
          <Menu className="shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-40 p-1" align="start">
        {renderActions({ row })}
      </PopoverContent>
    </Popover>
  )
}
