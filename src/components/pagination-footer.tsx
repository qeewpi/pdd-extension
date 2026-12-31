import * as React from "react";
import { Divider, Group, Pagination, Paper, Select, Text } from "@mantine/core";

export interface PaginationFooterProps {
  totalItems: number;
  noun: string;
  page: number;
  pageSize: number;
  pageSizeOptions: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  /** Wrap in a bordered Paper card (e.g. below stacked parcel cards) */
  withCard?: boolean;
  /** Render a top Divider when embedded inside an existing Paper card */
  withDivider?: boolean;
}

/**
 * Shared pagination bar built strictly on native Mantine <Pagination> + <Select>.
 * Displays a tabular-nums range summary, numbered page controls, and rows-per-page selector.
 */
export function PaginationFooter({
  totalItems,
  noun,
  page,
  pageSize,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
  withCard = false,
  withDivider = false,
}: PaginationFooterProps) {
  const selectData = React.useMemo(
    () => pageSizeOptions.map((n) => ({ value: String(n), label: String(n) })),
    [pageSizeOptions]
  );

  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const content = (
    <Group
      justify="space-between"
      gap="sm"
      px="md"
      py="xs"
      wrap="wrap"
      align="center"
    >
      <Text
        size="xs"
        c="dimmed"
        style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
      >
        Showing{" "}
        <Text span fw={600} c="var(--mantine-color-text)">
          {start}–{end}
        </Text>{" "}
        of{" "}
        <Text span fw={600} c="var(--mantine-color-text)">
          {totalItems}
        </Text>{" "}
        {noun}
      </Text>

      <Pagination
        size="sm"
        radius="md"
        total={totalPages}
        value={safePage}
        onChange={onPageChange}
        siblings={1}
        boundaries={1}
        aria-label={`${noun} pagination`}
      />

      <Group gap="xs" wrap="nowrap">
        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
          Per page
        </Text>
        <Select
          size="xs"
          w={72}
          allowDeselect={false}
          aria-label={`${noun} per page`}
          value={String(pageSize)}
          onChange={(val) => {
            if (!val) return;
            const parsed = Number(val);
            if (Number.isFinite(parsed) && parsed > 0) {
              onPageSizeChange(parsed);
            }
          }}
          data={selectData}
        />
      </Group>
    </Group>
  );

  if (withCard) {
    return (
      <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
        {content}
      </Paper>
    );
  }

  return (
    <>
      {withDivider && <Divider />}
      {content}
    </>
  );
}
