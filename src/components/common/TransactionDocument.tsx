import { Fragment } from "react";
import { Download, FileText, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadTransactionDocx, downloadTransactionPdf } from "@/lib/transaction-document-export";
import { formatMoney } from "@/lib/format";
import type { TransactionDocumentModel } from "@/lib/transaction-documents";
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
      <div className="max-w-full overflow-x-auto pb-2">
        <article className="transaction-print-sheet box-border min-h-[297mm] w-[210mm] max-w-none space-y-5 overflow-hidden rounded-lg border bg-white p-[16mm] text-slate-800 shadow-sm">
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
            </div>
            <div className="min-w-40 text-left sm:text-right">
              <h4 className="text-xl font-extrabold uppercase tracking-wider text-primary">
                {model.title}
              </h4>
              <p className="mt-1 break-all text-xs font-semibold text-slate-500">{model.number}</p>
              <span className="mt-2 inline-flex rounded bg-emerald-700 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                {model.status}
              </span>
            </div>
          </header>
          <div className="grid gap-4 border-b py-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                {model.counterpartyLabel}
              </p>
              <p className="break-words text-sm font-semibold">{model.counterparty}</p>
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
            <table className="w-full min-w-[38rem] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-primary text-white">
                  <th className="px-2 py-2 font-bold uppercase">No.</th>
                  <th className="px-2 py-2 font-bold uppercase">Description</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">Qty</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">Unit price</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">Tax</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">Amount</th>
                </tr>
              </thead>
              <tbody>
                {model.lines.map((item, index) => (
                  <tr key={`${item.itemNumber}-${index}`} className="border-b border-slate-200">
                    <td className="px-2 py-3 align-top">{item.itemNumber}</td>
                    <td className="max-w-64 whitespace-pre-wrap px-2 py-3 align-top">
                      {item.description}
                    </td>
                    <td className="px-2 py-3 text-right align-top">{item.quantity}</td>
                    <td className="px-2 py-3 text-right align-top">
                      {item.unitPrice === null ? "—" : formatMoney(item.unitPrice, model.currency)}
                    </td>
                    <td className="px-2 py-3 text-right align-top">
                      {item.taxRate === null ? "—" : `${item.taxRate}%`}
                    </td>
                    <td className="px-2 py-3 text-right align-top">
                      {item.amount === null ? "—" : formatMoney(item.amount, model.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ml-auto flex max-w-sm items-center justify-between gap-4 border-t-2 border-slate-300 pt-3">
            <span className="font-bold uppercase tracking-wide text-primary">
              {model.amountLabel}
            </span>
            <span className="text-base font-extrabold tabular">
              {formatMoney(model.amount, model.currency)}
            </span>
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
          {model.acceptanceFields.length > 0 && (
            <section className="grid gap-x-8 gap-y-6 border-t pt-4 sm:grid-cols-2">
              {model.acceptanceFields.map((field, index) => (
                <div
                  key={`${field}-${index}`}
                  className="border-b border-dotted border-slate-400 pb-2"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    {field}
                  </p>
                </div>
              ))}
            </section>
          )}
          <footer className="border-t pt-3 text-[10px] leading-relaxed text-slate-500">
            {model.disclaimer}
          </footer>
        </article>
      </div>
    </section>
  );
}
