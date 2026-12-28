import * as React from "react";
import { Box } from "@mantine/core";

export interface ResizableColumnDef<TColumnId extends string> {
  id: TColumnId;
  label: string;
  minWidth?: number;
  defaultWidth?: number;
  /** Disable drag-resizing for utility columns (e.g. checkbox, actions). */
  resizable?: boolean;
}

const DEFAULT_MIN_WIDTH = 64;
const KEYBOARD_STEP_PX = 16;

function readStoredWidths<TColumnId extends string>(
  storageKey: string
): Partial<Record<TColumnId, number>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`pdd-col-widths:${storageKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const result: Partial<Record<TColumnId, number>> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value >= 32) {
        result[key as TColumnId] = Math.round(value);
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeStoredWidths<TColumnId extends string>(
  storageKey: string,
  widths: Partial<Record<TColumnId, number>>
) {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(widths).length === 0) {
      window.localStorage.removeItem(`pdd-col-widths:${storageKey}`);
    } else {
      window.localStorage.setItem(
        `pdd-col-widths:${storageKey}`,
        JSON.stringify(widths)
      );
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useResizableColumns<TColumnId extends string>(
  storageKey: string,
  columns: readonly ResizableColumnDef<TColumnId>[]
) {
  const [widths, setWidths] = React.useState<
    Partial<Record<TColumnId, number>>
  >(() => readStoredWidths<TColumnId>(storageKey));
  const [resizingId, setResizingId] = React.useState<TColumnId | null>(null);

  React.useEffect(() => {
    writeStoredWidths(storageKey, widths);
  }, [storageKey, widths]);

  const setColumnWidth = React.useCallback(
    (columnId: TColumnId, nextWidth: number, minWidth?: number) => {
      const floor = minWidth ?? DEFAULT_MIN_WIDTH;
      const clamped = Math.max(floor, Math.round(nextWidth));
      setWidths((prev) =>
        prev[columnId] === clamped ? prev : { ...prev, [columnId]: clamped }
      );
    },
    []
  );

  const resetColumnWidth = React.useCallback((columnId: TColumnId) => {
    setWidths((prev) => {
      if (!(columnId in prev)) return prev;
      const next = { ...prev };
      delete next[columnId];
      return next;
    });
  }, []);

  const startResize = React.useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      columnId: TColumnId,
      minWidth?: number
    ) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const th = e.currentTarget.closest("th");
      if (!th) return;

      const startX = e.clientX;
      const startWidth = th.getBoundingClientRect().width;
      const floor = minWidth ?? DEFAULT_MIN_WIDTH;

      setResizingId(columnId);

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onPointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX;
        const clamped = Math.max(floor, Math.round(startWidth + delta));
        setWidths((prev) =>
          prev[columnId] === clamped ? prev : { ...prev, [columnId]: clamped }
        );
      };

      const onPointerUp = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        setResizingId(null);
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    []
  );

  const handleKeyDown = React.useCallback(
    (
      e: React.KeyboardEvent<HTMLElement>,
      columnId: TColumnId,
      minWidth?: number
    ) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Enter") {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Enter") {
        resetColumnWidth(columnId);
        return;
      }
      const th = e.currentTarget.closest("th");
      const currentWidth =
        widths[columnId] ?? th?.getBoundingClientRect().width ?? minWidth ?? 120;
      const delta = e.key === "ArrowRight" ? KEYBOARD_STEP_PX : -KEYBOARD_STEP_PX;
      setColumnWidth(columnId, currentWidth + delta, minWidth);
    },
    [resetColumnWidth, setColumnWidth, widths]
  );

  /**
   * Compute total minimum table width across visible columns so the table
   * always spans at least 100% of its container and scrolls cleanly only when
   * fixed/min column widths exceed the available viewport.
   */
  const getTableMinWidth = React.useCallback(
    (
      visibleCols: readonly ResizableColumnDef<TColumnId>[],
      extraWidth = 0
    ): number => {
      return visibleCols.reduce((sum, col) => {
        const w = widths[col.id] ?? col.defaultWidth ?? col.minWidth ?? DEFAULT_MIN_WIDTH;
        return sum + w;
      }, extraWidth);
    },
    [widths]
  );

  /**
   * Return the `<col>` width for a given column.
   * One flexible column (default: the primary column not explicitly resized)
   * stays fluid (`undefined`) so the table always fills 100% of available
   * space while all other columns retain their exact fixed pixel width.
   */
  const getColWidth = React.useCallback(
    (
      col: ResizableColumnDef<TColumnId>,
      visibleCols: readonly ResizableColumnDef<TColumnId>[],
      flexColumnId?: TColumnId
    ): number | undefined => {
      const explicit = widths[col.id];
      if (explicit !== undefined) return explicit;

      // Determine which column absorbs leftover viewport space
      const preferredFlex =
        flexColumnId && visibleCols.some((c) => c.id === flexColumnId)
          ? flexColumnId
          : visibleCols.find((c) => c.resizable !== false)?.id;

      // Only leave the designated flex column fluid if the user hasn't resized it
      if (col.id === preferredFlex) return undefined;

      return col.defaultWidth ?? col.minWidth;
    },
    [widths]
  );

  // Keep references stable for callers that inspect all columns
  void columns;

  return {
    widths,
    resizingId,
    startResize,
    resetColumnWidth,
    handleKeyDown,
    getTableMinWidth,
    getColWidth,
  };
}

export interface ColumnResizeHandleProps {
  label: string;
  isResizing: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onDoubleClick: (e: React.MouseEvent<HTMLElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void;
}

export function ColumnResizeHandle({
  label,
  isResizing,
  onPointerDown,
  onDoubleClick,
  onKeyDown,
}: ColumnResizeHandleProps) {
  const [hovered, setHovered] = React.useState(false);
  const active = isResizing || hovered;

  return (
    <Box
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label} column`}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: 8,
        cursor: "col-resize",
        touchAction: "none",
        userSelect: "none",
        zIndex: 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
      }}
    >
      <Box
        style={{
          width: active ? 2 : 1,
          height: active ? "100%" : "55%",
          backgroundColor: active
            ? "var(--mantine-primary-color-filled)"
            : "var(--mantine-color-default-border)",
          transition: "background-color 120ms ease, height 120ms ease",
        }}
      />
    </Box>
  );
}
