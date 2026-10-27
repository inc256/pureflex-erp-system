import { Fragment } from "react";
import { Download, FileText, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadTransactionDocx, downloadTransactionPdf } from "@/lib/transaction-document-export";
import { formatMoney } from "@/lib/format";
import type {
  TransactionDocumentLine,
  TransactionDocumentModel,
} from "@/lib/transaction-documents";
import logo from "@/assets/logo.png";

export function TransactionDocument({ model }: { model: TransactionDocumentModel }) {
  const downloadPdf = () => {
    try {
      downloadTransactionPdf(model);
      toast.success("PDF downloaded.");
    } catch (error) {
      console.error("Unable to generate the transaction PDF.", error);
      toast.error("Could not generate the PDF. Try printing this document instead.");
    }
  };

  const downloadDocx = async () => {
    try {
      await downloadTransactionDocx(model);
      toast.success("Word document downloaded.");
    } catch (error) {
      console.error("Unable to generate the transaction DOCX.", error);
      toast.error("Could not generate the Word document.");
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
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPdf}>
            <Download /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => void downloadDocx()}>
            <FileText /> DOCX
          </Button>
        </div>
      </div>
      <div className="transaction-preview-scroll max-w-full overflow-x-auto pb-2">
        <article className="transaction-print-sheet transaction-preview-sheet box-border flex min-h-[297mm] w-[210mm] max-w-none flex-col gap-5 overflow-hidden rounded-lg border bg-white p-[16mm] text-slate-800 shadow-sm">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-primary pb-4">
            <div>
              <img
                src={logo}
                alt="Pureflex Systems"
                className="h-14 w-40 object-contain object-left"
              />
              {model.companyName !== "Pureflex Systems Integration Ltd" && (
                <p className="mt-1 text-xs font-semibold text-slate-700">{model.companyName}</p>
              )}
              {model.footerDetails.length > 0 && (
                <p className="mt-1 max-w-xs text-[9px] leading-relaxed text-slate-500">
                  {model.footerDetails
                    .filter((detail) => !detail.startsWith("Company:"))
                    .join(" · ")}
                </p>
              )}
            </div>
            <div className="min-w-40 text-left sm:text-right">
              <h4 className="text-xl font-extrabold uppercase tracking-wider text-primary">
                {model.title}
              </h4>
              <p className="mt-1 break-all text-xs font-semibold text-slate-500">{model.number}</p>
            </div>
          </header>
          <div className="grid gap-4 border-b py-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                {model.attention?.title ? "Attention" : model.counterpartyLabel}
              </p>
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
              {model.project && (
                <p className="mt-1 break-words text-xs text-slate-600">Project: {model.project}</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                Document details
              </p>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-xs">
                <dt className="text-slate-500">Date</dt>
                <dd className="text-right font-semibold">{model.date}</dd>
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
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-left text-[10px]">
              <thead>
                <tr className="bg-primary text-white">
                  <th className="w-[8%] px-1.5 py-2 font-bold uppercase">No.</th>
                  <th className="w-[34%] px-1.5 py-2 font-bold uppercase">Description</th>
                  <th className="w-[9%] px-1.5 py-2 text-right font-bold uppercase">Qty</th>
                  <th className="w-[18%] px-1.5 py-2 text-right font-bold uppercase">Unit price</th>
                  <th className="w-[31%] px-1.5 py-2 text-right font-bold uppercase">Amount</th>
                </tr>
              </thead>
              <tbody>
                {model.lines.map((item, index) => (
                  <tr key={`${item.itemNumber}-${index}`} className="border-b border-slate-200">
                    <td className="break-all px-1.5 py-3 align-top">{item.itemNumber}</td>
                    <td className="break-words whitespace-pre-wrap px-1.5 py-3 align-top">
                      {item.description}
                    </td>
                    <td className="break-words px-1.5 py-3 text-right align-top">
                      {item.quantity}
                    </td>
                    <td className="break-words px-1.5 py-3 text-right align-top">
                      {item.unitPrice === null ? "—" : formatMoney(item.unitPrice, model.currency)}
                    </td>
                    <td className="break-words px-1.5 py-3 text-right align-top">
                      {item.amount === null ? "—" : formatMoney(item.amount, model.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ml-auto w-full max-w-sm space-y-2 border-t-2 border-slate-300 pt-3 text-sm">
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
          {model.notes && (
            <section className="border-t pt-3">
              <h5 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                Notes
              </h5>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {model.notes}
              </p>
            </section>
          )}
          {model.signatureDataUrl && (
            <section className="border-t pt-3">
              <img
                src={model.signatureDataUrl}
                alt={`Digital signature of ${model.signerName}`}
                className="mb-1 h-12 max-w-40 object-contain object-left"
              />
              <p className="text-[10px] text-slate-600">Digitally signed by {model.signerName}</p>
            </section>
          )}
          <footer className="mt-auto border-t pt-3 text-[10px] leading-relaxed text-slate-500">
            {model.footerDetails.length > 0 && (
              <p className="mb-1 font-medium">{model.footerDetails.join(" · ")}</p>
            )}
            <p>{model.disclaimer}</p>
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
      <ol className="space-y-2">
        {lines.map((item, index) => (
          <li
            key={`${item.itemNumber}-${index}`}
            className="min-w-0 rounded-md border bg-background p-3"
          >
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="flex min-w-0 items-start gap-2">
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                  {item.itemNumber}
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
          </li>
        ))}
      </ol>
      {showTotal && (
        <div className="flex justify-end gap-4 border-t pt-3 text-sm font-semibold">
          <span>Line-item subtotal</span>
          <span className="tabular">{formatMoney(total, currency)}</span>
        </div>
      )}
    </div>
  );
}
