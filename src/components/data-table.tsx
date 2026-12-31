import * as React from "react";
import {
  Badge,
  Divider,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import {
  ChevronDown,
  ChevronSelectorVertical,
  ChevronUp,
} from "@untitledui/icons";
import { ColumnVisibilityMenu } from "@/components/column-visibility-menu";
import {
  ColumnResizeHandle,
  useResizableColumns,
} from "@/hooks/use-resizable-columns";

export type DataTableSortDirection = "ascending" | "descending";

export interface DataTableSortDescriptor {
  column?: string;
  direction?: DataTableSortDirection;
}

export interface DataTableColumn<TColumnId extends string> {
  id: TColumnId;
  label: string;
  headerLabel?: string;
  isRowHeader?: boolean;
  allowsSorting?: boolean;
  minWidth?: number;
  defaultWidth?: number;
  resizable?: boolean;
  align?: "left" | "right" | "center";
}

export interface DataTableProps<TItem extends object, TColumnId extends string> {
  ariaLabel: string;
  title: string;
  badge?: string;
  description?: string;
  /** Extra controls rendered beside the Columns menu in the card header */
  headerActions?: React.ReactNode;
  /** Optional bar rendered between header and table */
  subHeader?: React.ReactNode;
  /** Optional empty state rendered when items is empty */
  emptyState?: React.ReactNode;
  /** Optional footer rendered flush inside the card below the table */
  footer?: React.ReactNode;
  columns: DataTableColumn<TColumnId>[];
  visibleColumns: Set<TColumnId>;
  defaultVisibleColumns: TColumnId[];
  onVisibleColumnsChange: (next: Set<TColumnId>) => void;
  items: TItem[];
  getRowId: (item: TItem) => string;
  renderCell: (item: TItem, column: DataTableColumn<TColumnId>) => React.ReactNode;
  onRowAction?: (item: TItem) => void;
  sortDescriptor?: DataTableSortDescriptor;
  onSortChange?: (descriptor: DataTableSortDescriptor) => void;
}

export function DataTable<TItem extends object, TColumnId extends string>({
  ariaLabel,
  title,
  badge,
  description,
  headerActions,
  subHeader,
  emptyState,
  footer,
  columns,
  visibleColumns,
  defaultVisibleColumns,
  onVisibleColumnsChange,
  items,
  getRowId,
  renderCell,
  onRowAction,
  sortDescriptor,
  onSortChange,
}: DataTableProps<TItem, TColumnId>) {
  const activeColumns = React.useMemo(
    () => columns.filter((c) => visibleColumns.has(c.id)),
    [columns, visibleColumns]
  );

  const storageKey = React.useMemo(
    () => ariaLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    [ariaLabel]
  );
  const {
    resizingId,
    startResize,
    resetColumnWidth,
    handleKeyDown,
    getTableMinWidth,
    getColWidth,
  } = useResizableColumns(storageKey, columns);

  const flexColumnId = React.useMemo(
    () => activeColumns.find((c) => c.isRowHeader)?.id ?? activeColumns[0]?.id,
    [activeColumns]
  );
  const tableMinWidth = React.useMemo(
    () => Math.max(720, getTableMinWidth(activeColumns)),
    [activeColumns, getTableMinWidth]
  );

  const handleSort = (columnId: TColumnId) => {
    if (!onSortChange) return;
    const isSame = sortDescriptor?.column === columnId;
    const nextDirection: DataTableSortDirection =
      isSame && sortDescriptor?.direction === "ascending"
        ? "descending"
        : "ascending";
    onSortChange({ column: columnId, direction: nextDirection });
  };

  return (
    <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
      <Group justify="space-between" gap="md" px="md" py="sm" wrap="wrap">
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Group gap="xs" wrap="nowrap">
            <Title order={5}>{title}</Title>
            {badge && (
              <Badge variant="light" size="sm">
                {badge}
              </Badge>
            )}
          </Group>
          {description && (
            <Text size="xs" c="dimmed">
              {description}
            </Text>
          )}
        </Stack>

        <Group gap="xs" wrap="nowrap">
          {headerActions}
          <ColumnVisibilityMenu
            columns={columns}
            visibleColumns={visibleColumns}
            defaultColumns={defaultVisibleColumns}
            onChange={onVisibleColumnsChange}
          />
        </Group>
      </Group>

      <Divider />
      {subHeader}

      {items.length === 0 && emptyState ? (
        emptyState
      ) : (
        <Table.ScrollContainer minWidth={tableMinWidth}>
          <Table
            aria-label={ariaLabel}
            highlightOnHover
            verticalSpacing="xs"
            horizontalSpacing="md"
            style={{ width: "100%", tableLayout: "fixed" }}
          >
            <colgroup>
              {activeColumns.map((column) => {
                const w = getColWidth(column, activeColumns, flexColumnId);
                return (
                  <col
                    key={column.id}
                    style={w !== undefined ? { width: w } : undefined}
                  />
                );
              })}
            </colgroup>
            <Table.Thead>
              <Table.Tr>
                {activeColumns.map((column) => {
                  const isSorted = sortDescriptor?.column === column.id;
                  const align = column.align ?? "left";
                  const canResize = column.resizable !== false;
                  return (
                    <Table.Th
                      key={column.id}
                      style={{
                        position: "relative",
                        minWidth: column.minWidth,
                        textAlign: align,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                      }}
                    >
                      {column.allowsSorting && onSortChange ? (
                        <UnstyledButton
                          onClick={() => handleSort(column.id)}
                          style={{ width: "100%" }}
                        >
                          <Group
                            gap={4}
                            wrap="nowrap"
                            justify={
                              align === "right"
                                ? "flex-end"
                                : align === "center"
                                  ? "center"
                                  : "flex-start"
                            }
                          >
                            <Text size="xs" fw={600} c="dimmed" truncate="end">
                              {column.headerLabel ?? column.label}
                            </Text>
                            {isSorted ? (
                              sortDescriptor?.direction === "descending" ? (
                                <ChevronDown size={14} />
                              ) : (
                                <ChevronUp size={14} />
                              )
                            ) : (
                              <ChevronSelectorVertical size={14} />
                            )}
                          </Group>
                        </UnstyledButton>
                      ) : (
                        <Text size="xs" fw={600} c="dimmed" truncate="end">
                          {column.headerLabel ?? column.label}
                        </Text>
                      )}
                      {canResize && (
                        <ColumnResizeHandle
                          label={column.headerLabel ?? column.label}
                          isResizing={resizingId === column.id}
                          onPointerDown={(e) =>
                            startResize(e, column.id, column.minWidth)
                          }
                          onDoubleClick={() => resetColumnWidth(column.id)}
                          onKeyDown={(e) =>
                            handleKeyDown(e, column.id, column.minWidth)
                          }
                        />
                      )}
                    </Table.Th>
                  );
                })}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((item) => (
                <Table.Tr
                  key={getRowId(item)}
                  onClick={onRowAction ? () => onRowAction(item) : undefined}
                  style={onRowAction ? { cursor: "pointer" } : undefined}
                >
                  {activeColumns.map((column) => (
                    <Table.Td
                      key={column.id}
                      style={{
                        textAlign: column.align ?? "left",
                        verticalAlign: "top",
                        overflow: "hidden",
                      }}
                    >
                      {renderCell(item, column)}
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {items.length > 0 && footer}
    </Paper>
  );
}
