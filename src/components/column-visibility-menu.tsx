import { Button, Checkbox, Group, Menu } from "@mantine/core";
import { Columns03 } from "@untitledui/icons";

export interface ColumnOption<T extends string> {
  id: T;
  label: string;
}

export interface ColumnVisibilityMenuProps<T extends string> {
  columns: ColumnOption<T>[];
  visibleColumns: Set<T>;
  defaultColumns: T[];
  onChange: (next: Set<T>) => void;
}

export function ColumnVisibilityMenu<T extends string>({
  columns,
  visibleColumns,
  defaultColumns,
  onChange,
}: ColumnVisibilityMenuProps<T>) {
  const toggleColumn = (id: T) => {
    const next = new Set(visibleColumns);
    if (next.has(id)) {
      if (next.size <= 1) return;
      next.delete(id);
    } else {
      next.add(id);
    }
    onChange(next);
  };

  return (
    <Menu shadow="md" width={220} position="bottom-end" closeOnItemClick={false}>
      <Menu.Target>
        <Button variant="default" size="sm" leftSection={<Columns03 size={16} />}>
          Columns
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Toggle table columns</Menu.Label>
        {columns.map((col) => (
          <Menu.Item key={col.id} onClick={() => toggleColumn(col.id)}>
            <Checkbox
              size="xs"
              label={col.label}
              checked={visibleColumns.has(col.id)}
              onChange={() => toggleColumn(col.id)}
              style={{ pointerEvents: "none" }}
            />
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Group justify="space-between" px="xs" py={4} gap="xs">
          <Button
            variant="subtle"
            size="compact-xs"
            color="gray"
            onClick={() => onChange(new Set(columns.map((c) => c.id)))}
          >
            Show all
          </Button>
          <Button
            variant="subtle"
            size="compact-xs"
            color="gray"
            onClick={() => onChange(new Set(defaultColumns))}
          >
            Reset default
          </Button>
        </Group>
      </Menu.Dropdown>
    </Menu>
  );
}
