import {
  AlignmentType,
  BorderStyle,
  Document,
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
  const left = 16;
  const right = pageWidth - 16;
  const bottom = pageHeight - 18;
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
  if (model.status) {
    pdf.setFillColor(238, 246, 241);
    pdf.roundedRect(left, y, right - left, 9, 1, 1, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(GREEN);
    pdf.text(model.status.toUpperCase(), left + 3, y + 6);
  }
  pdf.setTextColor(MUTED);
  pdf.text(`Date: ${model.date}`, right - 3, y + 6, { align: "right" });
  y += 15;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(RED);
  pdf.text(model.counterpartyLabel.toUpperCase(), left, y);
  y += 6;
  addLabelValue("Name", model.counterparty, left, left + 30, right - left - 30);
  if (model.project) addLabelValue("Project", model.project, left, left + 30, right - left - 30);
  if (model.dueDate !== "—")
    addLabelValue(model.dueDateLabel, model.dueDate, left, left + 30, right - left - 30);
  y += 3;

  if (model.metadata.length) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(RED);
    pdf.text("DOCUMENT DETAILS", left, y);
    y += 5;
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
    quantity: right - 82,
    unitPrice: right - 59,
    tax: right - 34,
    amount: right,
  };
  ensureSpace(13);
  pdf.setFillColor(RED);
  pdf.rect(left, y, right - left, 8, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(255, 255, 255);
  pdf.text("NO.", tableColumns.number + 2, y + 5.3);
  pdf.text("DESCRIPTION", tableColumns.description, y + 5.3);
  pdf.text("QTY", tableColumns.quantity, y + 5.3, { align: "right" });
  pdf.text("UNIT PRICE", tableColumns.unitPrice, y + 5.3, { align: "right" });
  pdf.text("TAX", tableColumns.tax, y + 5.3, { align: "right" });
  pdf.text("AMOUNT", tableColumns.amount - 2, y + 5.3, { align: "right" });
  y += 8;

  model.lines.forEach((item, index) => {
    const descLines = pdf.splitTextToSize(
      item.description,
      tableColumns.quantity - tableColumns.description - 5,
    );
    const rowHeight = Math.max(8, descLines.length * 4.2 + 3);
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
    pdf.text(item.itemNumber, tableColumns.number + 2, y + 5);
    pdf.text(descLines, tableColumns.description, y + 5);
    pdf.text(item.quantity, tableColumns.quantity, y + 5, { align: "right" });
    pdf.text(formatDocumentMoney(item.unitPrice, model.currency), tableColumns.unitPrice, y + 5, {
      align: "right",
    });
    pdf.text(item.taxRate === null ? "—" : `${item.taxRate}%`, tableColumns.tax, y + 5, {
      align: "right",
    });
    pdf.text(formatDocumentMoney(item.amount, model.currency), tableColumns.amount - 2, y + 5, {
      align: "right",
    });
    y += rowHeight;
  });

  ensureSpace(22);
  y += 7;
  pdf.setDrawColor(BORDER);
  pdf.line(right - 68, y, right, y);
  y += 8;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(RED);
  pdf.text(model.amountLabel, right - 68, y);
  pdf.text(formatMoney(model.amount, model.currency), right, y, { align: "right" });
  y += 10;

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

  if (model.acceptanceFields.length) {
    ensureSpace(12 + Math.ceil(model.acceptanceFields.length / 2) * 20);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(RED);
    pdf.text("AUTHORIZATION / ACKNOWLEDGEMENT", left, y);
    y += 8;
    model.acceptanceFields.forEach((field, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = left + column * ((right - left) / 2);
      const fieldY = y + row * 18;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7);
      pdf.setTextColor(MUTED);
      pdf.text(field, x, fieldY);
      pdf.setDrawColor(BORDER);
      pdf.line(x, fieldY + 8, x + (right - left) / 2 - 8, fieldY + 8);
    });
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(MUTED);
    pdf.text(model.disclaimer, left, pageHeight - 10, { maxWidth: right - left - 18 });
    pdf.text(`${page} / ${pages}`, right, pageHeight - 10, { align: "right" });
  }
  pdf.save(`${safeFilename(model.number)}.pdf`);
}

function cell(text: string, width: number, heading = false) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    margins: { top: 90, bottom: 90, left: 100, right: 100 },
    ...(heading ? { shading: { fill: RED, type: ShadingType.CLEAR } } : {}),
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      left: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
      right: { style: BorderStyle.SINGLE, size: 1, color: BORDER },
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: heading,
            color: heading ? "FFFFFF" : INK,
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
          children: row.map((value, columnIndex) =>
            cell(value, widths[columnIndex] ?? 1000, rowIndex === 0),
          ),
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
          text: [model.number, model.status].filter(Boolean).join(" · "),
          bold: true,
          color: GREEN,
        }),
      ],
      spacing: { after: 240 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: model.counterpartyLabel.toUpperCase(), bold: true, color: GREEN }),
      ],
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [new TextRun({ text: model.counterparty, bold: true })],
      spacing: { after: 80 },
    }),
    ...(model.project
      ? [
          new Paragraph({
            children: [new TextRun({ text: `Project: ${model.project}` })],
            spacing: { after: 80 },
          }),
        ]
      : []),
    new Paragraph({
      children: [new TextRun({ text: `Date: ${model.date}` })],
      spacing: { after: 80 },
    }),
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
      [["Detail", "Value"], ...model.metadata.map((item) => [item.label, item.value])],
      [3000, 7200],
    ),
    new Paragraph({
      children: [new TextRun({ text: "ITEMS", bold: true, color: RED })],
      spacing: { before: 240, after: 80 },
    }),
    docTable(
      [
        ["No.", "Description", "Qty", "Unit price", "Tax (%)", "Amount"],
        ...model.lines.map((item) => [
          item.itemNumber,
          item.description,
          item.quantity,
          formatDocumentMoney(item.unitPrice, model.currency),
          item.taxRate === null ? "—" : `${item.taxRate}%`,
          formatDocumentMoney(item.amount, model.currency),
        ]),
      ],
      [800, 3700, 900, 1700, 900, 1700],
    ),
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
    ...(model.acceptanceFields.length
      ? [
          new Paragraph({
            children: [
              new TextRun({ text: "AUTHORIZATION / ACKNOWLEDGEMENT", bold: true, color: RED }),
            ],
            spacing: { before: 240, after: 100 },
          }),
          ...model.acceptanceFields.map(
            (field) =>
              new Paragraph({
                children: [new TextRun({ text: `${field}:  ______________________________` })],
                spacing: { before: 160, after: 160 },
              }),
          ),
        ]
      : []),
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
            margin: { top: 850, right: 850, bottom: 850, left: 850 },
          },
        },
        children: paragraphs,
      },
    ],
  });
  saveBlob(await Packer.toBlob(document), `${safeFilename(model.number)}.docx`);
}
