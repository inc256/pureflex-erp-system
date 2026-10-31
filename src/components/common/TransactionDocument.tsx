import { Fragment, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import {
  downloadTransactionPreviewPdf,
  printTransactionPreview,
} from "@/lib/transaction-document-export";
import type {
  TransactionDocumentLine,
  TransactionDocumentModel,
} from "@/lib/transaction-documents";
import logo from "@/assets/logo.png";

export function TransactionDocument({ model }: { model: TransactionDocumentModel }) {
  const sheetRef = useRef<HTMLElement>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const [printing, setPrinting] = useState(false);

  const savePdf = async () => {
    if (!sheetRef.current) {
      toast.error("The document preview is not available to save.");
      return;
    }

    setSavingPdf(true);
    try {
      await downloadTransactionPreviewPdf(sheetRef.current, model);
      toast.success("PDF saved to your device.");
    } catch (error) {
      console.error("Unable to save the transaction document preview as PDF.", error);
      toast.error("Could not save the PDF. Please try again.");
    } finally {
      setSavingPdf(false);
    }
  };

  const printPreview = async () => {
    if (!sheetRef.current) {
      toast.error("The document preview is not available to print.");
      return;
    }

    setPrinting(true);
    try {
      await printTransactionPreview(sheetRef.current);
    } catch (error) {
      console.error("Unable to print the transaction document preview.", error);
      toast.error("Could not prepare the document for printing. Please try again.");
    } finally {
      setPrinting(false);
    }
  };

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Document preview</h3>
          <p className="text-xs text-muted-foreground">
            Generate a print-ready document from this local record.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void printPreview()}
            disabled={printing}
          >
            <Printer /> {printing ? "Preparing…" : "Print"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void savePdf()} disabled={savingPdf}>
            <Download /> {savingPdf ? "Saving PDF…" : "Save PDF"}
          </Button>
        </div>
      </div>
      <div className="transaction-preview-scroll max-w-full overflow-x-auto pb-2">
        <article
          ref={sheetRef}
          className="transaction-print-sheet transaction-preview-sheet relative isolate box-border flex min-h-[297mm] w-[210mm] max-w-none flex-col gap-3 overflow-hidden rounded-lg border bg-white p-[12mm] text-slate-800 shadow-sm"
        >
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-4 border-primary pb-2">
            <div>
              <img
                src={logo}
                alt="Pureflex Systems"
                className="h-12 w-36 object-contain object-left"
              />
              {model.companyName !== "Pureflex Systems Integration Ltd" && (
                <p className="mt-1 text-xs font-semibold text-slate-700">{model.companyName}</p>
              )}
              <p className="mt-1 text-[9px] font-medium text-slate-500">TIN: {model.tin}</p>
            </div>
            <div className="min-w-40 text-left sm:text-right">
              <h4 className="text-xl font-extrabold uppercase tracking-wider text-primary">
                {model.title}
              </h4>
              <p className="mt-1 break-all text-xs font-semibold text-slate-500">{model.number}</p>
            </div>
          </header>
          <div className="grid gap-3 border-b py-2 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                {model.attention?.title ? "Attention" : model.counterpartyLabel}
              </p>
              {model.title === "Tax Invoice" || model.title === "Delivery Note" ? (
                <>
                  {model.attention?.contact && (
                    <p className="break-words text-sm font-semibold">{model.attention.contact}</p>
                  )}
                  {model.attention?.email && (
                    <p className="mt-1 break-words text-xs text-slate-600">
                      {model.attention.email}
                    </p>
                  )}
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                    Address
                  </p>
                  <p className="mt-1 break-words text-sm font-semibold">{model.counterparty}</p>
                  {model.attention?.location && (
                    <p className="mt-1 break-words text-xs text-slate-600">
                      {model.attention.location}
                    </p>
                  )}
                  {model.title === "Tax Invoice" && (
                    <p className="mt-1 break-words text-xs text-slate-600">
                      <span className="font-medium">Client TIN:</span>{" "}
                      {model.recipientTin || "Not provided"}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {model.attention?.title && (
                    <p className="break-words text-sm font-semibold">{model.attention.title}</p>
                  )}
                  <p className="break-words text-sm font-semibold">
                    {model.attention?.title ? `Company: ${model.counterparty}` : model.counterparty}
                  </p>
                  {model.attention &&
                    [
                      ["Contact", model.attention.contact],
                      ["Location", model.attention.location],
                      ["Email", model.attention.email],
                    ].map(
                      ([label, value]) =>
                        value && (
                          <p key={label} className="mt-1 break-words text-xs text-slate-600">
                            <span className="font-medium">{label}:</span> {value}
                          </p>
                        ),
                    )}
                </>
              )}
            </div>
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                Document details
              </p>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t pt-2 text-xs">
                {model.dueDate !== "—" && (
                  <>
                    <dt className="text-slate-500">{model.dueDateLabel}</dt>
                    <dd className="text-right font-semibold">{model.dueDate}</dd>
                  </>
                )}
                {model.metadata.map((item) => (
                  <Fragment key={`${item.label}-${item.value}`}>
                    <dt className="text-slate-500">{item.label}</dt>
                    <dd className="break-words text-right font-semibold">{item.value}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
          </div>
          <div className="transaction-lines overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-left text-[10px]">
              <thead>
                <tr className="bg-primary text-white">
                  <th className="w-[25%] border border-slate-600 px-1.5 py-2 font-bold uppercase">
                    Model / Part no.
                  </th>
                  <th className="w-[28%] border border-slate-600 px-1.5 py-2 font-bold uppercase">
                    Description
                  </th>
                  <th className="w-[9%] border border-slate-600 px-1.5 py-2 text-right font-bold uppercase">
                    Qty
                  </th>
                  <th className="w-[18%] border border-slate-600 px-1.5 py-2 text-right font-bold uppercase">
                    Unit price
                  </th>
                  <th className="w-[20%] border border-slate-600 px-1.5 py-2 text-right font-bold uppercase">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {model.lines.map((item, index) =>
                  item.type === "heading" ? (
                    <tr key={`${item.itemNumber}-${index}`}>
                      <td
                        colSpan={5}
                        className="border border-slate-600 bg-[#0BDA51] px-2 py-2 text-center font-bold text-white"
                      >
                        {item.description}
                      </td>
                    </tr>
                  ) : (
                    <tr key={`${item.itemNumber}-${index}`}>
                      <td className="break-all border border-slate-600 px-1.5 py-1.5 align-top">
                        {item.modelPartNumber}
                      </td>
                      <td className="break-words whitespace-pre-wrap border border-slate-600 px-1.5 py-1.5 align-top">
                        {item.description}
                      </td>
                      <td className="break-words border border-slate-600 px-1.5 py-1.5 text-right align-top">
                        {item.quantity}
                      </td>
                      <td className="break-words border border-slate-600 px-1.5 py-1.5 text-right align-top">
                        {item.unitPrice === null
                          ? "—"
                          : formatMoney(item.unitPrice, model.currency)}
                      </td>
                      <td className="break-words border border-slate-600 px-1.5 py-1.5 text-right align-top">
                        {item.amount === null ? "—" : formatMoney(item.amount, model.currency)}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <div className="ml-auto w-full max-w-sm space-y-1 border-t-2 border-slate-300 pt-2 text-xs">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold tabular">
                {formatMoney(model.subtotal, model.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-600">Tax ({model.taxRate}%)</span>
              <span className="font-semibold tabular">
                {formatMoney(model.taxAmount, model.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-2">
              <span className="font-bold uppercase tracking-wide text-primary">
                {model.amountLabel}
              </span>
              <span className="text-base font-extrabold tabular">
                {formatMoney(model.amount, model.currency)}
              </span>
            </div>
          </div>
          {["Quotation", "Tax Invoice", "Local Purchase Order", "Purchase Order"].includes(
            model.title,
          ) &&
            model.termsConditions.length > 0 && (
              <section className="border-t pt-2">
                <h5 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Terms & Conditions
                </h5>
                <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
                  {model.termsConditions.map((term, index) => (
                    <li key={`${term.title}-${index}`} className="break-words whitespace-pre-wrap">
                      <span className="font-semibold">{term.title}</span>
                      {term.value && `: ${term.value}`}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          {model.notes && (
            <section className="border-t pt-2">
              <h5 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                Notes
              </h5>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {model.notes}
              </p>
            </section>
          )}
          {model.title === "Tax Invoice" && (
            <section className="border-t pt-2">
              <h5 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                Bank Details
              </h5>
              <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                {[
                  ["Account name", model.bankDetails.accountName],
                  ["A/C", model.bankDetails.accountNumber],
                  ["Branch", model.bankDetails.branch],
                  ["SWIFT", model.bankDetails.swiftCode],
                ].map(([label, value]) => (
                  <div key={label} className="flex gap-2">
                    <dt className="font-semibold text-slate-700">{label}:</dt>
                    <dd className="text-slate-600">{value || "Not set in Settings"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {["Local Purchase Order", "Purchase Order"].includes(model.title) ? (
            <section className="ml-auto max-w-[45%] border-t pt-3 text-right">
              <h5 className="text-[10px] font-bold uppercase tracking-widest text-primary">
                Authorised by
              </h5>
              {model.signatureDataUrl && (
                <img
                  src={model.signatureDataUrl}
                  alt={`Digital signature of ${model.signerName}`}
                  className="mt-1 ml-auto h-12 max-w-40 object-contain object-right"
                />
              )}
              {!model.signatureDataUrl && <div className="mt-20 ml-auto h-px w-40 bg-slate-400" />}
              <p className="text-xs font-semibold">{model.signerName}</p>
              {model.signerTitle && <p className="text-xs text-slate-600">{model.signerTitle}</p>}
              {model.signerEmail && <p className="text-xs text-slate-600">{model.signerEmail}</p>}
              {model.signerPhone && <p className="text-xs text-slate-600">{model.signerPhone}</p>}
            </section>
          ) : (
            <div className="grid gap-6 border-t pt-3 sm:grid-cols-2">
              <section>
                <h5 className="text-[10px] font-bold uppercase tracking-widest text-primary">
                  {["Tax Invoice", "Delivery Note"].includes(model.title)
                    ? `Received on behalf of ${model.counterparty}`
                    : "Received By"}
                </h5>
                <div className="mt-20 h-px bg-slate-400" />
                <p className="mt-1 text-xs text-slate-600">Signature</p>
              </section>
              {(model.signatureDataUrl ||
                model.signerName ||
                ["Tax Invoice", "Delivery Note"].includes(model.title)) && (
                <section className="text-right">
                  <h5 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                    {["Tax Invoice", "Delivery Note"].includes(model.title)
                      ? `Submitted on behalf of ${model.companyName}`
                      : "Submitted By"}
                  </h5>
                  {model.signatureDataUrl && (
                    <img
                      src={model.signatureDataUrl}
                      alt={`Digital signature of ${model.signerName}`}
                      className="mb-1 ml-auto h-12 max-w-40 object-contain object-right"
                    />
                  )}
                  {!model.signatureDataUrl && (
                    <div className="mb-1 ml-auto mt-20 h-px w-40 bg-slate-400" />
                  )}
                  <p className="text-xs font-semibold">{model.signerName}</p>
                  {model.signerTitle && (
                    <p className="text-xs text-slate-600">{model.signerTitle}</p>
                  )}
                  {model.signerEmail && (
                    <p className="text-xs text-slate-600">{model.signerEmail}</p>
                  )}
                  {model.signerPhone && (
                    <p className="text-xs text-slate-600">{model.signerPhone}</p>
                  )}
                </section>
              )}
            </div>
          )}
          <footer className="mt-auto border-t pt-3 text-center text-[10px] leading-relaxed text-slate-500">
            {model.footerDetails.length > 0 && (
              <p className="font-medium">{model.footerDetails.join(" · ")}</p>
            )}
          </footer>
        </article>
      </div>
    </section>
  );
}

export function LineItemsDisplay({
  lines,
  currency,
  showTotal = false,
}: {
  lines: TransactionDocumentLine[];
  currency: string;
  showTotal?: boolean;
}) {
  const total = lines.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {lines.map((item, index) =>
          item.type === "heading" ? (
            <h4 key={`${item.itemNumber}-${index}`} className="text-sm font-bold text-foreground">
              {item.description}
            </h4>
          ) : (
            <div
              key={`${item.itemNumber}-${index}`}
              className="min-w-0 rounded-md border bg-background p-3"
            >
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="flex min-w-0 items-start gap-2">
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                    {item.modelPartNumber ?? ""}
                  </span>
                  <p className="break-words whitespace-pre-wrap text-sm font-semibold">
                    {item.description}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular">
                  {item.amount === null ? "—" : formatMoney(item.amount, currency)}
                </p>
              </div>
              <p className="mt-2 break-words text-xs text-muted-foreground">
                Qty {item.quantity}
                <span className="px-1.5">·</span>
                Unit price {item.unitPrice === null ? "—" : formatMoney(item.unitPrice, currency)}
              </p>
            </div>
          ),
        )}
      </div>
      {showTotal && (
        <div className="flex justify-end gap-4 border-t pt-3 text-sm font-semibold">
          <span>Line-item subtotal</span>
          <span className="tabular">{formatMoney(total, currency)}</span>
        </div>
      )}
    </div>
  );
}
