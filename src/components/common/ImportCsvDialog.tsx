import { useMemo, useRef, useState } from "react";
import { CircleAlert, FileUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/common/FormField";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ErpModule, ErpRecord } from "@/lib/record-store";

type ImportedRow = { values: Partial<ErpRecord>; line: number; error?: string };

export function ImportCsvDialog({
  module,
  records,
  onImport,
}: {
  module: ErpModule;
  records: ErpRecord[];
  onImport: (rows: Partial<ErpRecord>[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const imported = useMemo<ImportedRow[]>(() => {
    const existing = new Set(records.map((record) => record.reference.toLowerCase()));
    const references = new Set<string>();
    return rows.map((cells, index) => {
      const values: Partial<ErpRecord> = {};
      for (const field of module.fields) {
        const header = mapping[field.key];
        if (!header) continue;
        const column = headers.indexOf(header);
        if (column < 0) continue;
        const cell = cells[column]?.trim() ?? "";
        if (field.type === "number" && cell) values[field.key] = Number(cell);
        else if (field.type === "checkbox") values[field.key] = /^(true|yes|1)$/i.test(cell);
        else values[field.key] = cell;
      }
      const missing = module.fields
        .filter((field) => field.required && !String(values[field.key] ?? "").trim())
        .map((field) => field.label);
      const reference = String(values.reference ?? "").toLowerCase();
      if (reference && (existing.has(reference) || references.has(reference))) {
        return {
          values,
          line: index + 2,
          error: `Duplicate reference "${String(values.reference)}"`,
        };
      }
      if (reference) references.add(reference);
      if (missing.length)
        return { values, line: index + 2, error: `Missing ${missing.join(", ")}` };
      if (
        Object.values(values).some((value) => typeof value === "number" && !Number.isFinite(value))
      ) {
        return { values, line: index + 2, error: "Contains an invalid number" };
      }
      return { values, line: index + 2 };
    });
  }, [headers, mapping, module.fields, records, rows]);

  const selectableFields = module.fields.filter(
    (field) => field.key !== "reference" || headers.length > 0,
  );

  async function readFile(file?: File) {
    if (!file) return;
    try {
      const parsed = parseCsv(await file.text());
      const nextHeaders = parsed.shift()?.map((header) => header.trim()) ?? [];
      if (nextHeaders.length < 2 || parsed.length === 0) {
        throw new Error("The CSV needs a header row and at least one data row.");
      }
      setFileName(file.name);
      setHeaders(nextHeaders);
      setRows(parsed);
      setMapping(
        Object.fromEntries(
          module.fields.map((field) => {
            const found = nextHeaders.find(
              (header) =>
                normalize(header) === normalize(field.key) ||
                normalize(header) === normalize(field.label),
            );
            return [field.key, found ?? ""];
          }),
        ),
      );
      setError("");
      setOpen(true);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not read the CSV file.";
      setError(message);
      toast.error(message);
    }
  }

  function confirmImport() {
    const valid = imported.filter((row) => !row.error);
    if (!valid.length) {
      setError(
        "No valid rows are ready to import. Map the required columns and resolve duplicates.",
      );
      return;
    }
    onImport(valid.map((row) => row.values));
    const skipped = imported.length - valid.length;
    toast.success(
      `Imported ${valid.length} row${valid.length === 1 ? "" : "s"}${skipped ? `; skipped ${skipped} invalid or duplicate row${skipped === 1 ? "" : "s"}` : ""}.`,
    );
    setOpen(false);
    setRows([]);
    setHeaders([]);
    setFileName("");
  }

  return (
    <>
      <div>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label={`Choose ${module.title} CSV`}
          onChange={(event) => readFile(event.target.files?.[0])}
        />
        <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
          <FileUp /> Import CSV
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Import {module.title}</DialogTitle>
            <DialogDescription>
              {fileName} · Review column mapping, duplicates and validation before adding rows.
              Existing records will never be overwritten.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-danger-soft/50 px-3 py-2.5 text-sm text-destructive"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {selectableFields.map((field) => (
              <label key={field.key} className="space-y-1 text-sm">
                <span className="font-medium">
                  {field.label}
                  {field.required ? " *" : ""}
                </span>
                <NativeSelect
                  value={mapping[field.key] ?? ""}
                  onChange={(event) =>
                    setMapping((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  className="h-9"
                >
                  <option value="">Do not import</option>
                  {headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            ))}
          </div>
          <div className="rounded-md border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-3 py-2 text-xs">
              <span>
                {rows.length} row{rows.length === 1 ? "" : "s"} detected
              </span>
              <span>
                {imported.filter((row) => !row.error).length} ready ·{" "}
                {imported.filter((row) => row.error).length} skipped
              </span>
            </div>
            <div className="max-h-56 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    {headers.map((header) => (
                      <th
                        key={header}
                        className="whitespace-nowrap border-b px-2 py-2 font-semibold"
                      >
                        {header}
                      </th>
                    ))}
                    <th className="border-b px-2 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody>
                  {imported.slice(0, 8).map((row) => (
                    <tr key={row.line}>
                      {headers.map((header) => (
                        <td key={header} className="max-w-48 truncate border-b px-2 py-2">
                          {row.values[mappedKey(header, mapping)]?.toString() ?? "—"}
                        </td>
                      ))}
                      <td
                        className={`border-b px-2 py-2 ${row.error ? "text-primary" : "text-success"}`}
                      >
                        {row.error ?? "Ready"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmImport} disabled={!imported.some((row) => !row.error)}>
              Import valid rows
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mappedKey(header: string, mapping: Record<string, string>) {
  return Object.entries(mapping).find(([, selectedHeader]) => selectedHeader === header)?.[0] ?? "";
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  if (value || row.length) {
    row.push(value);
    if (row.some((cell) => cell.trim())) rows.push(row);
  }
  return rows;
}
