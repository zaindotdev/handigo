import type { ReactNode } from "react";
import { Checkbox } from "./checkbox";
import { cn } from "@/lib/utils";

export interface TableColumn<T> {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  label,
  rows,
  columns,
  rowKey,
  selectedKeys,
  onSelectionChange,
  bulkActions,
}: {
  label: string;
  rows: T[];
  columns: TableColumn<T>[];
  rowKey: (row: T) => string;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  bulkActions?: ReactNode;
}) {
  const toggle = (key: string, selected: boolean) => {
    const next = new Set(selectedKeys);
    if (selected) next.add(key);
    else next.delete(key);
    onSelectionChange?.(next);
  };
  const selectable = Boolean(onSelectionChange);
  return (
    <section aria-label={label} className="min-w-0">
      {selectedKeys && selectedKeys.size > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-primary bg-primary-soft p-3"
        >
          <span className="text-small font-medium text-primary">
            {selectedKeys.size} selected
          </span>
          {bulkActions}
        </div>
      )}
      <div className="hidden overflow-x-auto rounded-lg md:block">
        <table className="w-full  text-start text-small">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className="w-14 px-2">
                  <Checkbox
                    aria-label="Select all rows"
                    isSelected={
                      rows.length > 0 &&
                      rows.every((row) => selectedKeys?.has(rowKey(row)))
                    }
                    isIndeterminate={
                      Boolean(selectedKeys?.size) &&
                      !rows.every((row) => selectedKeys?.has(rowKey(row)))
                    }
                    onChange={(selected) =>
                      onSelectionChange?.(
                        selected ? new Set(rows.map(rowKey)) : new Set(),
                      )
                    }
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={cn(
                    "h-12 px-4 text-start font-semibold",
                    column.className,
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={cn(
                  "border-t border-border transition-colors duration-150 hover:bg-muted",
                  selectedKeys?.has(rowKey(row)) && "bg-primary-soft",
                )}
              >
                {selectable && (
                  <td className="px-2">
                    <Checkbox
                      aria-label={`Select record ${rowKey(row)}`}
                      isSelected={selectedKeys?.has(rowKey(row))}
                      onChange={(selected) => toggle(rowKey(row), selected)}
                    />
                  </td>
                )}
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      "min-h-12 px-4 py-3 align-middle",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <article
            key={rowKey(row)}
            className={cn(
              "rounded-lg border border-border bg-surface p-4",
              selectedKeys?.has(rowKey(row)) &&
                "border-primary bg-primary-soft",
            )}
          >
            {selectable && (
              <Checkbox
                aria-label={`Select record ${rowKey(row)}`}
                isSelected={selectedKeys?.has(rowKey(row))}
                onChange={(selected) => toggle(rowKey(row), selected)}
                className="mb-2 w-auto justify-start gap-2"
              >
                <span className="text-small">Select record</span>
              </Checkbox>
            )}
            <dl className="space-y-3">
              {columns.map((column) => (
                <div
                  key={column.id}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3"
                >
                  <dt className="text-small text-muted-foreground">
                    {column.label}
                  </dt>
                  <dd className="min-w-0 break-words text-small text-foreground">
                    {column.cell(row)}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
