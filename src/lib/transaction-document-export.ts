import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import jsPDF from "jspdf";
import { formatMoney } from "@/lib/format";
import type { TransactionDocumentModel } from "@/lib/transaction-documents";
import logoDataUrl from "@/assets/logo.png?inline";

const RED = "C8102E";
const GREEN = "1E8A4C";
const INK = "202633";
const MUTED = "626B78";
const BORDER = "D9DEE7";

function safeFilename(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDocumentMoney(amount: number | null, currency: string) {
  return amount === null ? "—" : formatMoney(amount, currency);
}

export function downloadTransactionPdf(model: TransactionDocumentModel) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const left = 12;
  const right = pageWidth - 12;
  const bottom = pageHeight - 30;
  let y = 18;

  const drawHeader = () => {
    pdf.setFillColor(RED);
    pdf.rect(0, 0, pageWidth, 3, "F");
    pdf.addImage(logoDataUrl, "PNG", left, y - 10, 40, 20);
    if (model.companyName !== "Pureflex Systems Integration Ltd") {
      pdf.setTextColor(INK);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.text(model.companyName, left, y + 13, { maxWidth: 48 });
    }
    pdf.setTextColor(RED);
    pdf.setFontSize(22);
    pdf.text(model.title.toUpperCase(), right, y + 1, { align: "right" });
    pdf.setTextColor(MUTED);
    pdf.setFontSize(9);
    pdf.text(model.number, right, y + 7, { align: "right" });
    pdf.setDrawColor(RED);
    pdf.setLineWidth(0.6);
    pdf.line(left, y + 13, right, y + 13);
    y += 22;
  };

  const ensureSpace = (height: number) => {
    if (y + height <= bottom) return;
    pdf.addPage();
    y = 16;
    drawHeader();
  };

  const addLabelValue = (
    label: string,
    value: string,
    x: number,
    valueX: number,
    width: number,
  ) => {
    const lines = pdf.splitTextToSize(value || "—", width);
    const height = Math.max(5, lines.length * 4.5);
    ensureSpace(height + 1);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(MUTED);
    pdf.text(label, x, y);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(INK);
    pdf.text(lines, valueX, y);
    y += height;
  };

  drawHeader();
  if (model.title !== "Customer Invoice" && model.title !== "Delivery Note") {
    pdf.setTextColor(MUTED);
    pdf.text(`Date: ${model.date}`, right - 3, y + 6, { align: "right" });
  }
  y += 15;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(RED);
  pdf.text((model.attention?.title ? "ATTENTION" : model.counterpartyLabel).toUpperCase(), left, y);
  y += 6;
  if (model.title === "Customer Invoice" || model.title === "Delivery Note") {
    if (model.attention?.contact)
      addLabelValue("Name", model.attention.contact, left, left + 30, right - left - 30);
    if (model.attention?.email)
      addLabelValue("Email", model.attention.email, left, left + 30, right - left - 30);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(GREEN);
    pdf.text("ADDRESS", left, y + 3);
    y += 7;
    addLabelValue("Name", model.counterparty, left, left + 30, right - left - 30);
    if (model.attention?.location)
      addLabelValue("Location", model.attention.location, left, left + 30, right - left - 30);
  } else if (model.attention?.title) {
    addLabelValue("Title", model.attention.title, left, left + 30, right - left - 30);
    addLabelValue("Company", model.counterparty, left, left + 30, right - left - 30);
  } else {
    addLabelValue("Name", model.counterparty, left, left + 30, right - left - 30);
  }
  if (model.title !== "Customer Invoice" && model.title !== "Delivery Note" && model.attention) {
    if (model.attention.contact)
      addLabelValue("Contact", model.attention.contact, left, left + 30, right - left - 30);
    if (model.attention.location)
      addLabelValue("Location", model.attention.location, left, left + 30, right - left - 30);
    if (model.attention.email)
      addLabelValue("Email", model.attention.email, left, left + 30, right - left - 30);
  }
  if (model.dueDate !== "—")
    addLabelValue(model.dueDateLabel, model.dueDate, left, left + 30, right - left - 30);
  y += 3;

  if (model.metadata.length) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(RED);
    pdf.text("DOCUMENT DETAILS", left, y);
    y += 5;
    addLabelValue("TIN", model.tin, left, left + 31, right - left - 31);
    y += 1;
    const middle = pageWidth / 2;
    model.metadata.forEach((item, index) => {
      const isRight = index % 2 === 1;
      const x = isRight ? middle + 3 : left;
      const valueX = x + 31;
      const width = isRight ? right - valueX : middle - valueX - 3;
      if (index > 0 && index % 2 === 0) y += 1;
      addLabelValue(item.label, item.value, x, valueX, width);
    });
    y += 3;
  }

  const tableColumns = {
    number: left,
    description: left + 14,
    quantity: right - 68,
    unitPrice: right - 43,
    amount: right,
  };
  ensureSpace(13);
  pdf.setFillColor(RED);
  pdf.rect(left, y, right - left, 7, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(255, 255, 255);
  pdf.text("MODEL / PART NO.", tableColumns.number + 2, y + 4.7);
  pdf.text("DESCRIPTION", tableColumns.description, y + 4.7);
  pdf.text("QTY", tableColumns.quantity, y + 4.7, { align: "right" });
  pdf.text("UNIT PRICE", tableColumns.unitPrice, y + 4.7, { align: "right" });
  pdf.text("AMOUNT", tableColumns.amount - 2, y + 4.7, { align: "right" });
  y += 7;

  model.lines.forEach((item, index) => {
    if (item.type === "heading") {
      ensureSpace(8);
      pdf.setFillColor(GREEN);
      pdf.rect(left, y, right - left, 7, "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(255, 255, 255);
      pdf.text(item.description, (left + right) / 2, y + 4.7, { align: "center" });
      y += 7;
      return;
    }
    const descLines = pdf.splitTextToSize(
      item.description,
      tableColumns.quantity - tableColumns.description - 5,
    );
    const rowHeight = Math.max(6.5, descLines.length * 3.7 + 2.5);
    ensureSpace(rowHeight);
    if (index % 2 === 1) {
      pdf.setFillColor(248, 249, 251);
      pdf.rect(left, y, right - left, rowHeight, "F");
    }
    pdf.setDrawColor(BORDER);
    pdf.setLineWidth(0.15);
    pdf.line(left, y + rowHeight, right, y + rowHeight);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(INK);
    pdf.text(item.modelPartNumber ?? "", tableColumns.number + 2, y + 4);
    pdf.text(descLines, tableColumns.description, y + 4);
    pdf.text(item.quantity, tableColumns.quantity, y + 4, { align: "right" });
    pdf.text(formatDocumentMoney(item.unitPrice, model.currency), tableColumns.unitPrice, y + 4, {
      align: "right",
    });
    pdf.text(formatDocumentMoney(item.amount, model.currency), tableColumns.amount - 2, y + 4, {
      align: "right",
    });
    y += rowHeight;
  });

  ensureSpace(32);
  y += 5;
  pdf.setDrawColor(BORDER);
  pdf.line(right - 68, y, right, y);
  y += 6;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(MUTED);
  pdf.text("Subtotal", right - 68, y);
  pdf.text(formatMoney(model.subtotal, model.currency), right, y, { align: "right" });
  y += 6;
  pdf.text(`Tax (${model.taxRate}%)`, right - 68, y);
  pdf.text(formatMoney(model.taxAmount, model.currency), right, y, { align: "right" });
  y += 7;
  pdf.setFontSize(10);
  pdf.setTextColor(RED);
  pdf.text(model.amountLabel, right - 68, y);
  pdf.text(formatMoney(model.amount, model.currency), right, y, { align: "right" });
  y += 10;

  if (
    ["Quotation", "Customer Invoice", "Local Purchase Order"].includes(model.title) &&
    model.termsConditions.length
  ) {
    ensureSpace(model.termsConditions.length * 5 + 10);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(RED);
    pdf.text("TERMS & CONDITIONS", left, y);
    y += 5;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(INK);
    model.termsConditions.forEach((term, index) => {
      const text = term.value
        ? `${index + 1}. ${term.title}: ${term.value}`
        : `${index + 1}. ${term.title}`;
      const lines = pdf.splitTextToSize(text, right - left);
      ensureSpace(lines.length * 4.5 + 2);
      pdf.text(lines, left, y);
      y += lines.length * 4.5 + 2;
    });
    y += 2;
  }
  if (model.notes) {
    const notesLines = pdf.splitTextToSize(model.notes, right - left);
    ensureSpace(notesLines.length * 4.5 + 10);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(RED);
    pdf.text("NOTES", left, y);
    y += 5;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(INK);
    pdf.text(notesLines, left, y);
    y += notesLines.length * 4.5 + 5;
  }

  const bankValues = [
    ["Account name", model.bankDetails.accountName],
    ["A/C", model.bankDetails.accountNumber],
    ["Branch", model.bankDetails.branch],
    ["SWIFT", model.bankDetails.swiftCode],
  ]
    .filter(
      ([, value]) => model.title === "Customer Invoice" || model.title === "Delivery Note" || value,
    )
    .map(([label, value]) => [label, value || "Not set in Settings"]);
  if (
    (model.title === "Customer Invoice" || model.title === "Delivery Note") &&
    bankValues.length
  ) {
    ensureSpace(16);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(RED);
    pdf.text("BANK DETAILS", left, y);
    y += 5;
    pdf.setFontSize(7);
    bankValues.forEach(([label, value]) => {
      pdf.setTextColor(MUTED);
      pdf.text(`${label}:`, left, y);
      pdf.setTextColor(INK);
      pdf.text(value, left + 24, y);
      y += 4;
    });
    y += 2;
  }

  ensureSpace(30);
  pdf.setDrawColor(BORDER);
  pdf.line(left, y, right, y);
  y += 5;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(RED);
  if (model.title === "Local Purchase Order") {
    pdf.text("RESPONSIBLE PERSON", right, y, { align: "right" });
    y += 18;
    if (model.signatureDataUrl)
      pdf.addImage(model.signatureDataUrl, "PNG", right - 35, y - 17, 35, 16);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(INK);
    pdf.text(model.signerName, right, y, { align: "right" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(MUTED);
    [model.signerTitle, model.signerEmail, model.signerPhone]
      .filter(Boolean)
      .forEach((value, index) => {
        pdf.text(value, right, y + 4 + index * 4, { align: "right" });
      });
  } else {
    pdf.text("RECEIVED BY", left, y);
    pdf.text("SUBMITTED BY", right, y, { align: "right" });
    y += 18;
    pdf.setDrawColor(INK);
    pdf.line(left, y, left + 70, y);
    pdf.setTextColor(MUTED);
    pdf.setFont("helvetica", "normal");
    pdf.text("Signature", left, y + 4);
    if (model.signatureDataUrl || model.signerName) {
      if (model.signatureDataUrl)
        pdf.addImage(model.signatureDataUrl, "PNG", right - 35, y - 17, 35, 16);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(INK);
      pdf.text(model.signerName, right, y, { align: "right" });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7);
      pdf.setTextColor(MUTED);
      [model.signerTitle, model.signerEmail, model.signerPhone]
        .filter(Boolean)
        .forEach((value, index) => {
          pdf.text(value, right, y + 4 + index * 4, { align: "right" });
        });
    }
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(MUTED);
    const companyFooter = pdf.splitTextToSize(model.footerDetails.join("  ·  "), right - left);
    if (companyFooter.length) {
      pdf.text(companyFooter, left, pageHeight - 22);
    }
    pdf.text(model.disclaimer, left, pageHeight - 10, { maxWidth: right - left - 18 });
    pdf.text(`${page} / ${pages}`, right, pageHeight - 10, { align: "right" });
  }
  pdf.save(`${safeFilename(model.number)}.pdf`);
}

function cell(text: string, width: number, heading = false, titleRow = false) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    margins: { top: 50, bottom: 50, left: 80, right: 80 },
    ...(heading || titleRow
      ? { shading: { fill: titleRow ? GREEN : RED, type: ShadingType.CLEAR } }
      : {}),
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      left: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      right: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
    },
    children: [
      new Paragraph({
        alignment: titleRow ? AlignmentType.CENTER : undefined,
        children: [
          new TextRun({
            text,
            bold: heading || titleRow,
            color: heading || titleRow ? "FFFFFF" : INK,
            size: 18,
          }),
        ],
      }),
    ],
  });
}

function docTable(rows: string[][], widths: number[]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: widths,
    rows: rows.map(
      (row, rowIndex) =>
        new TableRow({
          children: row.map((value, columnIndex) => {
            const titleRow = row[0] === "__TITLE_ROW__";
            const visibleValue = titleRow ? (columnIndex === 1 ? row[1] : "") : value;
            return cell(visibleValue, widths[columnIndex] ?? 1000, rowIndex === 0, titleRow);
          }),
        }),
    ),
  });
}

export async function downloadTransactionDocx(model: TransactionDocumentModel) {
  const border = { style: BorderStyle.SINGLE, size: 1, color: BORDER };
  const logoBase64 = logoDataUrl.split(",")[1];
  if (!logoBase64) throw new Error("The Pureflex logo could not be loaded for the DOCX.");
  const logoBytes = Uint8Array.from(atob(logoBase64), (character) => character.charCodeAt(0));
  const paragraphs: (Paragraph | Table)[] = [
    new Paragraph({
      children: [
        new ImageRun({
          data: logoBytes,
          transformation: { width: 180, height: 93 },
          type: "png",
        }),
      ],
      spacing: { after: 100 },
    }),
    ...(model.companyName !== "Pureflex Systems Integration Ltd"
      ? [
          new Paragraph({
            children: [new TextRun({ text: model.companyName, bold: true, color: INK })],
            spacing: { after: 100 },
          }),
        ]
      : []),
    new Paragraph({
      children: [
        new TextRun({ text: model.title.toUpperCase(), bold: true, color: RED, size: 34 }),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: model.number,
          bold: true,
          color: MUTED,
        }),
      ],
      spacing: { after: 240 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: (model.attention?.title ? "ATTENTION" : model.counterpartyLabel).toUpperCase(),
          bold: true,
          color: GREEN,
        }),
      ],
      spacing: { after: 80 },
    }),
    ...(model.title === "Customer Invoice" || model.title === "Delivery Note"
      ? [
          ...(model.attention?.contact
            ? [
                new Paragraph({
                  children: [new TextRun({ text: model.attention.contact, bold: true })],
                  spacing: { after: 80 },
                }),
              ]
            : []),
          ...(model.attention?.email
            ? [
                new Paragraph({
                  children: [new TextRun({ text: model.attention.email })],
                  spacing: { after: 80 },
                }),
              ]
            : []),
          new Paragraph({
            children: [new TextRun({ text: "ADDRESS", bold: true, color: GREEN })],
            spacing: { before: 80, after: 80 },
          }),
          new Paragraph({
            children: [new TextRun({ text: model.counterparty, bold: true })],
            spacing: { after: 80 },
          }),
          ...(model.attention?.location
            ? [
                new Paragraph({
                  children: [new TextRun({ text: model.attention.location })],
                  spacing: { after: 80 },
                }),
              ]
            : []),
        ]
      : model.attention?.title
        ? [
            new Paragraph({
              children: [new TextRun({ text: `Title: ${model.attention.title}`, bold: true })],
              spacing: { after: 80 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Company: ${model.counterparty}`, bold: true })],
              spacing: { after: 80 },
            }),
          ]
        : [
            new Paragraph({
              children: [new TextRun({ text: model.counterparty, bold: true })],
              spacing: { after: 80 },
            }),
          ]),
    ...(model.title !== "Customer Invoice" && model.attention
      ? [
          ["Contact", model.attention.contact],
          ["Location", model.attention.location],
          ["Email", model.attention.email],
        ]
          .filter(([, value]) => value)
          .map(
            ([, value]) =>
              new Paragraph({
                children: [new TextRun({ text: String(value) })],
                spacing: { after: 80 },
              }),
          )
      : []),
    ...(model.title !== "Customer Invoice" && model.title !== "Delivery Note"
      ? [
          new Paragraph({
            children: [new TextRun({ text: `Date: ${model.date}` })],
            spacing: { after: 80 },
          }),
        ]
      : []),
    ...(model.dueDate !== "—"
      ? [
          new Paragraph({
            children: [new TextRun({ text: `${model.dueDateLabel}: ${model.dueDate}` })],
            spacing: { after: 80 },
          }),
        ]
      : []),
    new Paragraph({
      children: [new TextRun({ text: "DOCUMENT DETAILS", bold: true, color: RED })],
      spacing: { before: 180, after: 80 },
    }),
    docTable(
      [
        ["Detail", "Value"],
        ["TIN", model.tin],
        ...model.metadata.map((item) => [item.label, item.value]),
      ],
      [3000, 7200],
    ),
    new Paragraph({
      children: [new TextRun({ text: "ITEMS", bold: true, color: RED })],
      spacing: { before: 240, after: 80 },
    }),
    docTable(
      [
        ["Model / Part no.", "Description", "Qty", "Unit price", "Amount"],
        ...model.lines.map((item) =>
          item.type === "heading"
            ? ["__TITLE_ROW__", item.description, "", "", ""]
            : [
                item.modelPartNumber ?? "",
                item.description,
                item.quantity,
                formatDocumentMoney(item.unitPrice, model.currency),
                formatDocumentMoney(item.amount, model.currency),
              ],
        ),
      ],
      [800, 4300, 1000, 1900, 1700],
    ),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: `Subtotal: ${formatMoney(model.subtotal, model.currency)}`,
          color: MUTED,
        }),
      ],
      spacing: { before: 180 },
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: `Tax (${model.taxRate}%): ${formatMoney(model.taxAmount, model.currency)}`,
          color: MUTED,
        }),
      ],
      spacing: { before: 80 },
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: `${model.amountLabel}: ${formatMoney(model.amount, model.currency)}`,
          bold: true,
          color: RED,
          size: 24,
        }),
      ],
      spacing: { before: 180, after: 180 },
    }),
    ...(["Quotation", "Customer Invoice", "Local Purchase Order"].includes(model.title) &&
    model.termsConditions.length
      ? [
          new Paragraph({
            children: [new TextRun({ text: "TERMS & CONDITIONS", bold: true, color: RED })],
            spacing: { before: 160, after: 80 },
          }),
          ...model.termsConditions.map(
            (term, index) =>
              new Paragraph({
                text: term.value
                  ? `${index + 1}. ${term.title}: ${term.value}`
                  : `${index + 1}. ${term.title}`,
                spacing: { after: 40 },
              }),
          ),
        ]
      : []),
    ...(model.title === "Customer Invoice" || model.title === "Delivery Note"
      ? [
          new Paragraph({
            children: [new TextRun({ text: "BANK DETAILS", bold: true, color: RED })],
            spacing: { before: 160, after: 80 },
          }),
          ...[
            ["Account name", model.bankDetails.accountName],
            ["A/C", model.bankDetails.accountNumber],
            ["Branch", model.bankDetails.branch],
            ["SWIFT", model.bankDetails.swiftCode],
          ]
            .filter(
              ([, value]) =>
                model.title === "Customer Invoice" || model.title === "Delivery Note" || value,
            )
            .map(
              ([label, value]) =>
                new Paragraph({
                  children: [
                    new TextRun({ text: `${label}: `, bold: true }),
                    new TextRun({ text: value || "Not set in Settings" }),
                  ],
                }),
            ),
        ]
      : []),
    ...(model.title === "Local Purchase Order"
      ? (() => {
          const signatureBase64 = model.signatureDataUrl?.split(",")[1];
          const children: Paragraph[] = [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: "RESPONSIBLE PERSON", bold: true, color: RED })],
            }),
          ];
          if (signatureBase64)
            children.push(
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new ImageRun({
                    data: Uint8Array.from(atob(signatureBase64), (character) =>
                      character.charCodeAt(0),
                    ),
                    transformation: { width: 140, height: 64 },
                    type: "png",
                  }),
                ],
              }),
            );
          if (model.signerName)
            children.push(
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: model.signerName, bold: true })],
              }),
            );
          [model.signerTitle, model.signerEmail, model.signerPhone]
            .filter(Boolean)
            .forEach((value) =>
              children.push(
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: value, color: MUTED })],
                }),
              ),
            );
          return children;
        })()
      : [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: "RECEIVED BY", bold: true, color: RED })],
                      }),
                      new Paragraph({
                        text: "________________________________",
                        spacing: { before: 400 },
                      }),
                      new Paragraph({
                        children: [new TextRun({ text: "Signature", color: MUTED })],
                      }),
                    ],
                  }),
                  new TableCell({
                    children: (() => {
                      const children: Paragraph[] = [
                        new Paragraph({
                          alignment: AlignmentType.RIGHT,
                          children: [new TextRun({ text: "SUBMITTED BY", bold: true, color: RED })],
                        }),
                      ];
                      const signatureBase64 = model.signatureDataUrl?.split(",")[1];
                      if (signatureBase64)
                        children.push(
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new ImageRun({
                                data: Uint8Array.from(atob(signatureBase64), (character) =>
                                  character.charCodeAt(0),
                                ),
                                transformation: { width: 140, height: 64 },
                                type: "png",
                              }),
                            ],
                          }),
                        );
                      if (model.signerName)
                        children.push(
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [new TextRun({ text: model.signerName, bold: true })],
                          }),
                        );
                      [model.signerTitle, model.signerEmail, model.signerPhone]
                        .filter(Boolean)
                        .forEach((value) =>
                          children.push(
                            new Paragraph({
                              alignment: AlignmentType.RIGHT,
                              children: [new TextRun({ text: value, color: MUTED })],
                            }),
                          ),
                        );
                      return children;
                    })(),
                  }),
                ],
              }),
            ],
          }),
        ]),
    ...(model.notes
      ? [
          new Paragraph({
            children: [new TextRun({ text: "NOTES", bold: true, color: RED })],
            spacing: { before: 160, after: 80 },
          }),
          new Paragraph({
            children: [new TextRun({ text: model.notes })],
            spacing: { after: 180 },
          }),
        ]
      : []),
    new Paragraph({
      children: [new TextRun({ text: model.disclaimer, color: MUTED, size: 16, italics: true })],
      border: { top: { ...border, space: 8 } },
      spacing: { before: 240 },
    }),
  ];
  const document = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 650, right: 650, bottom: 650, left: 650 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: model.footerDetails.join("  ·  "),
                    color: MUTED,
                    size: 16,
                  }),
                ],
                border: { top: { ...border, space: 6 } },
              }),
            ],
          }),
        },
        children: paragraphs,
      },
    ],
  });
  saveBlob(await Packer.toBlob(document), `${safeFilename(model.number)}.docx`);
}
