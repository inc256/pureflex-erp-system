import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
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
import { TextWatermark } from "docx/watermarks";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { formatMoney } from "@/lib/format";
import type { TransactionDocumentModel } from "@/lib/transaction-documents";
import logoDataUrl from "@/assets/logo.png?inline";

const RED = "C8102E";
const GREEN = "1E8A4C";
const INK = "202633";
const MUTED = "626B78";
const BORDER = "87929E";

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
  let drawTableHeader: (() => void) | null = null;
  let repeatTableHeader = false;

  const drawHeader = () => {
    pdf.setFillColor(RED);
    pdf.rect(0, 0, pageWidth, 3, "F");
    pdf.addImage(logoDataUrl, "PNG", left, y - 10, 40, 20);
    if (model.companyName !== "Pureflex Systems Integration Ltd") {
      pdf.setTextColor(INK);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.text(model.companyName, left, y + 12, { maxWidth: 48 });
    }
    pdf.setTextColor(MUTED);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.text(`TIN: ${model.tin}`, left, y + 18);
    pdf.setTextColor(RED);
    pdf.setFontSize(22);
    pdf.text(model.title.toUpperCase(), right, y + 1, { align: "right" });
    pdf.setTextColor(MUTED);
    pdf.setFontSize(9);
    pdf.text(model.number, right, y + 7, { align: "right" });
    pdf.setDrawColor(RED);
    pdf.setLineWidth(0.6);
    pdf.line(left, y + 22, right, y + 22);
    y += 30;
  };

  const ensureSpace = (height: number) => {
    if (y + height <= bottom) return;
    pdf.addPage();
    y = 16;
    drawHeader();
    if (repeatTableHeader) drawTableHeader?.();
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
  y += 15;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(RED);
  pdf.text((model.attention?.title ? "ATTENTION" : model.counterpartyLabel).toUpperCase(), left, y);
  y += 6;
  if (model.title === "Tax Invoice" || model.title === "Delivery Note") {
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
    if (model.title === "Tax Invoice")
      addLabelValue(
        "Client TIN",
        model.recipientTin || "Not provided",
        left,
        left + 30,
        right - left - 30,
      );
  } else if (model.attention?.title) {
    addLabelValue("Title", model.attention.title, left, left + 30, right - left - 30);
    addLabelValue("Company", model.counterparty, left, left + 30, right - left - 30);
  } else {
    addLabelValue("Name", model.counterparty, left, left + 30, right - left - 30);
  }
  if (model.title !== "Tax Invoice" && model.title !== "Delivery Note" && model.attention) {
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

  const descriptionEnd = right - 83;
  const tableBoundaries = [left, left + 20, descriptionEnd, right - 65, right - 35, right];
  const tableColumns = {
    number: left + 2,
    description: left + 22,
    quantity: right - 67,
    unitPrice: right - 37,
    amount: right - 2,
  };
  drawTableHeader = () => {
    pdf.setFillColor(`#${RED}`);
    pdf.rect(left, y, right - left, 7, "F");
    pdf.setDrawColor(BORDER);
    pdf.setLineWidth(0.4);
    pdf.rect(left, y, right - left, 7);
    tableBoundaries.slice(1, -1).forEach((boundary) => pdf.line(boundary, y, boundary, y + 7));
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(255, 255, 255);
    pdf.text("MODEL / PART NO.", tableColumns.number + 2, y + 4.7);
    pdf.text("DESCRIPTION", tableColumns.description, y + 4.7);
    pdf.text("QTY", tableColumns.quantity, y + 4.7, { align: "right" });
    pdf.text("UNIT PRICE", tableColumns.unitPrice, y + 4.7, { align: "right" });
    pdf.text("AMOUNT", tableColumns.amount - 2, y + 4.7, { align: "right" });
    y += 7;
  };
  ensureSpace(13);
  drawTableHeader();
  repeatTableHeader = true;

  model.lines.forEach((item, index) => {
    if (item.type === "heading") {
      ensureSpace(8);
      pdf.setFillColor("#0BDA51");
      pdf.rect(left, y, right - left, 7, "F");
      pdf.setDrawColor(BORDER);
      pdf.setLineWidth(0.4);
      pdf.rect(left, y, right - left, 7);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(255, 255, 255);
      pdf.text(item.description, (left + right) / 2, y + 4.7, { align: "center" });
      y += 7;
      return;
    }
    const descLines = pdf.splitTextToSize(
      item.description,
      descriptionEnd - tableColumns.description - 4,
    );
    const rowHeight = Math.max(6.5, descLines.length * 3.7 + 2.5);
    ensureSpace(rowHeight);
    if (index % 2 === 1) {
      pdf.setFillColor(248, 249, 251);
      pdf.rect(left, y, right - left, rowHeight, "F");
    }
    pdf.setDrawColor(BORDER);
    pdf.setLineWidth(0.4);
    pdf.rect(left, y, right - left, rowHeight);
    tableBoundaries
      .slice(1, -1)
      .forEach((boundary) => pdf.line(boundary, y, boundary, y + rowHeight));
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
  repeatTableHeader = false;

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
    ["Quotation", "Tax Invoice", "Local Purchase Order", "Purchase Order"].includes(model.title) &&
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
  ].map(([label, value]) => [label, value || "Not set in Settings"]);
  if (model.title === "Tax Invoice" && bankValues.length) {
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
  if (["Local Purchase Order", "Purchase Order"].includes(model.title)) {
    pdf.text("AUTHORISED BY", right, y, { align: "right" });
    y += 18;
    if (model.signatureDataUrl)
      pdf.addImage(model.signatureDataUrl, "PNG", right - 35, y - 17, 35, 16);
    else {
      pdf.setDrawColor(INK);
      pdf.line(right - 70, y - 9, right, y - 9);
    }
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
    const usesOnBehalfLabels = ["Tax Invoice", "Delivery Note"].includes(model.title);
    pdf.setFontSize(usesOnBehalfLabels ? 7 : 8);
    pdf.text(
      usesOnBehalfLabels ? `RECEIVED ON BEHALF OF ${model.counterparty}` : "RECEIVED BY",
      left,
      y,
    );
    pdf.text(
      usesOnBehalfLabels ? `SUBMITTED ON BEHALF OF ${model.companyName}` : "SUBMITTED BY",
      right,
      y,
      { align: "right" },
    );
    y += 18;
    pdf.setDrawColor(INK);
    pdf.line(left, y, left + 70, y);
    pdf.setTextColor(MUTED);
    pdf.setFont("helvetica", "normal");
    pdf.text("Signature", left, y + 4);
    if (model.signatureDataUrl) {
      pdf.addImage(model.signatureDataUrl, "PNG", right - 35, y - 17, 35, 16);
    } else if (usesOnBehalfLabels || model.signerName) {
      pdf.setDrawColor(INK);
      pdf.line(right - 70, y - 9, right, y - 9);
    }
    if (model.signerName) {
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
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(25);
    pdf.setTextColor(225, 238, 228);
    pdf.text("ISO 9001:2015 Certified", pageWidth / 2, pageHeight / 2, {
      align: "center",
      angle: 45,
    });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(MUTED);
    const companyFooter = pdf.splitTextToSize(model.footerDetails.join("  ·  "), right - left);
    if (companyFooter.length) {
      pdf.text(companyFooter, pageWidth / 2, pageHeight - 22, { align: "center" });
    }
    pdf.text(model.disclaimer, pageWidth / 2, pageHeight - 10, {
      align: "center",
      maxWidth: right - left - 18,
    });
    pdf.text(`${page} / ${pages}`, right, pageHeight - 10, { align: "right" });
  }
  pdf.save(`${safeFilename(model.number)}.pdf`);
}

function cell(text: string, width: number, heading = false, titleRow = false) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    margins: { top: 50, bottom: 50, left: 80, right: 80 },
    ...(heading || titleRow
      ? { shading: { fill: titleRow ? "008000" : RED, type: ShadingType.CLEAR } }
      : {}),
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: BORDER },
      left: { style: BorderStyle.SINGLE, size: 8, color: BORDER },
      right: { style: BorderStyle.SINGLE, size: 8, color: BORDER },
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

async function renderTransactionPreviewPages(element: HTMLElement) {
  const layout = {
    headerBottom: 0,
    footerTop: 0,
    rowBreaks: [] as number[],
    tableHeaderTop: 0,
    tableHeaderBottom: 0,
    tableBodyTop: 0,
    tableBodyBottom: 0,
    hasTableRows: false,
    width: 0,
  };
  const canvas = await html2canvas(element, {
    backgroundColor: "#ffffff",
    logging: false,
    scale: 2,
    useCORS: true,
    onclone: (clonedDocument) => {
      const colorContext = clonedDocument.createElement("canvas").getContext("2d");
      const preview = clonedDocument.querySelector(".transaction-print-sheet");
      if (!colorContext || !preview) {
        throw new Error("Could not prepare the document preview for PDF export.");
      }
      const header = preview.querySelector<HTMLElement>(":scope > header");
      const footer = preview.querySelector<HTMLElement>(":scope > footer");
      const tableHeader = preview.querySelector<HTMLElement>(".transaction-lines thead");
      const tableRows = Array.from(
        preview.querySelectorAll<HTMLElement>(".transaction-lines tbody tr"),
      );
      if (!header || !footer || !tableHeader) {
        throw new Error("The document preview is missing its page header or footer.");
      }

      preview.style.setProperty("width", "210mm", "important");
      preview.style.setProperty("height", "auto", "important");
      preview.style.setProperty("min-height", "297mm", "important");
      preview.style.setProperty("max-height", "none", "important");
      preview.style.setProperty("overflow", "visible", "important");
      preview.style.setProperty("overflow-y", "visible", "important");
      preview.style.setProperty("transform", "none", "important");
      preview.style.setProperty("padding", "12mm", "important");
      const watermarkStyle = clonedDocument.createElement("style");
      watermarkStyle.textContent = ".transaction-print-sheet::before{display:none!important}";
      clonedDocument.head.append(watermarkStyle);

      const previewBounds = preview.getBoundingClientRect();
      layout.width = previewBounds.width;
      layout.headerBottom = header.getBoundingClientRect().bottom - previewBounds.top;
      layout.footerTop = footer.getBoundingClientRect().top - previewBounds.top;
      const tableHeaderBounds = tableHeader.getBoundingClientRect();
      layout.tableHeaderTop = tableHeaderBounds.top - previewBounds.top;
      layout.tableHeaderBottom = tableHeaderBounds.bottom - previewBounds.top;
      layout.rowBreaks = tableRows.map(
        (row) => row.getBoundingClientRect().bottom - previewBounds.top,
      );
      if (tableRows.length) {
        layout.hasTableRows = true;
        layout.tableBodyTop = tableRows[0]!.getBoundingClientRect().top - previewBounds.top;
        layout.tableBodyBottom =
          tableRows.at(-1)!.getBoundingClientRect().bottom - previewBounds.top;
      }

      const convertOklchToRgb = (value: string) => {
        const match = value.match(
          /^oklch\(\s*([+-]?[\d.]+)(%)?\s+([+-]?[\d.]+)(%)?\s+([+-]?[\d.]+)(deg|rad|turn)?(?:\s*\/\s*([+-]?[\d.]+)(%)?)?\s*\)$/i,
        );
        if (!match) return value;

        const lightness = Number(match[1]) / (match[2] ? 100 : 1);
        const chroma = Number(match[3]) * (match[4] ? 0.004 : 1);
        const hueValue = Number(match[5]);
        const hue =
          match[6]?.toLowerCase() === "rad"
            ? hueValue
            : (hueValue * (match[6]?.toLowerCase() === "turn" ? 360 : 1) * Math.PI) / 180;
        const alpha = match[7] === undefined ? 1 : Number(match[7]) / (match[8] ? 100 : 1);
        const a = chroma * Math.cos(hue);
        const b = chroma * Math.sin(hue);
        const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
        const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
        const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
        const toSrgb = (linear: number) => {
          const bounded = Math.max(0, Math.min(1, linear));
          return Math.round(
            (bounded <= 0.0031308 ? 12.92 * bounded : 1.055 * bounded ** (1 / 2.4) - 0.055) * 255,
          );
        };
        const red = toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
        const green = toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
        const blue = toSrgb(0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);

        return alpha < 1
          ? `rgba(${red}, ${green}, ${blue}, ${alpha})`
          : `rgb(${red}, ${green}, ${blue})`;
      };
      const normalizeCssValue = (value: string) =>
        value.replace(/oklch\([^)]*\)/gi, convertOklchToRgb);
      const normalizeRules = (rules: CSSRuleList) => {
        Array.from(rules).forEach((rule) => {
          if ("style" in rule) {
            const declaration = rule.style as CSSStyleDeclaration;
            Array.from({ length: declaration.length }, (_, index) =>
              declaration.item(index),
            ).forEach((property) => {
              const value = declaration.getPropertyValue(property);
              if (/oklch\(/i.test(value)) {
                declaration.setProperty(property, normalizeCssValue(value));
              }
            });
          }
          if ("cssRules" in rule) normalizeRules(rule.cssRules);
        });
      };
      Array.from(clonedDocument.styleSheets).forEach((sheet) => {
        if (
          sheet.href &&
          new URL(sheet.href, clonedDocument.baseURI).origin !== clonedDocument.location.origin
        ) {
          return;
        }
        normalizeRules(sheet.cssRules);
      });
      const elements = [preview, ...preview.querySelectorAll<HTMLElement>("*")];
      elements.forEach((item) => {
        const computed = clonedDocument.defaultView?.getComputedStyle(item);
        if (!computed) return;
        Array.from({ length: computed.length }, (_, index) => computed.item(index)).forEach(
          (property) => {
            const value = computed.getPropertyValue(property);
            if (/oklch\(/i.test(value)) {
              item.style.setProperty(property, normalizeCssValue(value));
            }
          },
        );
      });
    },
  });
  const scale = canvas.width / layout.width;
  const headerBottom = Math.ceil(layout.headerBottom * scale);
  const footerTop = Math.floor(layout.footerTop * scale);
  const footerHeight = canvas.height - footerTop;
  const pageHeight = Math.round((canvas.width * 297) / 210);
  const bodyCapacity = pageHeight - headerBottom - footerHeight;
  const bodyEnd = footerTop;
  if (bodyCapacity <= 0 || bodyEnd < headerBottom) {
    throw new Error("The document preview cannot be paginated at A4 size.");
  }

  const rowBreaks = layout.rowBreaks
    .map((point) => Math.round(point * scale))
    .sort((a, b) => a - b);
  const tableHeaderTop = Math.round(layout.tableHeaderTop * scale);
  const tableHeaderHeight = Math.round((layout.tableHeaderBottom - layout.tableHeaderTop) * scale);
  const tableBodyTop = Math.round(layout.tableBodyTop * scale);
  const tableBodyBottom = Math.round(layout.tableBodyBottom * scale);
  const segments: Array<{ start: number; end: number; repeatTableHeader: boolean }> = [];
  let sourceStart = headerBottom;
  while (sourceStart < bodyEnd) {
    const repeatTableHeader =
      layout.hasTableRows && sourceStart >= tableBodyTop && sourceStart < tableBodyBottom;
    const contentCapacity = bodyCapacity - (repeatTableHeader ? tableHeaderHeight : 0);
    if (contentCapacity <= 0) {
      throw new Error("The document table header is too large to paginate.");
    }
    const targetEnd = Math.min(sourceStart + contentCapacity, bodyEnd);
    if (targetEnd === bodyEnd) {
      segments.push({ start: sourceStart, end: bodyEnd, repeatTableHeader });
      break;
    }

    const safeBreaks = rowBreaks.filter(
      (point) =>
        point > sourceStart + contentCapacity * 0.6 && point <= targetEnd && point < bodyEnd,
    );
    const sourceEnd = safeBreaks.at(-1) ?? targetEnd;
    segments.push({ start: sourceStart, end: sourceEnd, repeatTableHeader });
    sourceStart = sourceEnd;
  }
  if (!segments.length) {
    segments.push({ start: headerBottom, end: bodyEnd, repeatTableHeader: false });
  }

  const pages = segments.map(({ start, end, repeatTableHeader }) => {
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = pageHeight;
    const context = pageCanvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the document preview for PDF export.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.save();
    context.translate(pageCanvas.width / 2, pageCanvas.height / 2);
    context.rotate((-35 * Math.PI) / 180);
    context.fillStyle = "rgba(30, 138, 76, 0.1)";
    context.font = `700 ${Math.round(32 * scale)}px Arial, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("ISO 9001:2015 Certified", 0, 0);
    context.restore();

    context.drawImage(canvas, 0, 0, canvas.width, headerBottom, 0, 0, canvas.width, headerBottom);
    if (repeatTableHeader) {
      context.drawImage(
        canvas,
        0,
        tableHeaderTop,
        canvas.width,
        tableHeaderHeight,
        0,
        headerBottom,
        canvas.width,
        tableHeaderHeight,
      );
    }
    context.drawImage(
      canvas,
      0,
      start,
      canvas.width,
      end - start,
      0,
      headerBottom + (repeatTableHeader ? tableHeaderHeight : 0),
      canvas.width,
      end - start,
    );
    context.drawImage(
      canvas,
      0,
      footerTop,
      canvas.width,
      footerHeight,
      0,
      pageHeight - footerHeight,
      canvas.width,
      footerHeight,
    );
    context.strokeStyle = "#e2e8f0";
    context.lineWidth = Math.max(1, scale);
    context.strokeRect(0, 0, pageCanvas.width, pageCanvas.height);
    return pageCanvas;
  });
  return pages;
}

export async function downloadTransactionPreviewPdf(
  element: HTMLElement,
  model: TransactionDocumentModel,
) {
  const pages = await renderTransactionPreviewPages(element);
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pages.forEach((page, index) => {
    if (index > 0) pdf.addPage();
    pdf.addImage(page.toDataURL("image/png"), "PNG", 0, 0, pageWidth, pageHeight);
  });
  pdf.save(`${safeFilename(model.number) || "transaction-document"}.pdf`);
}

export async function printTransactionPreview(element: HTMLElement) {
  const printFrame = document.createElement("iframe");
  printFrame.title = "Transaction document print preview";
  printFrame.setAttribute("aria-hidden", "true");
  printFrame.tabIndex = -1;
  printFrame.style.cssText = "position:fixed;width:0;height:0;border:0;left:0;bottom:0";
  document.body.append(printFrame);
  const printWindow = printFrame.contentWindow;
  const printDocument = printFrame.contentDocument;
  if (!printWindow || !printDocument) {
    printFrame.remove();
    throw new Error("The document could not be prepared for printing.");
  }

  try {
    const pages = await renderTransactionPreviewPages(element);
    printDocument.title = "Transaction document";
    const style = printDocument.createElement("style");
    style.textContent =
      "@page{size:A4;margin:0}html,body{margin:0;padding:0}body{background:#fff}.page{width:210mm;height:297mm;break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}img{display:block;width:210mm;height:297mm}";
    printDocument.head.append(style);

    const images = pages.map((page) => {
      const wrapper = printDocument.createElement("div");
      wrapper.className = "page";
      const image = printDocument.createElement("img");
      image.alt = "Transaction document page";
      image.src = page.toDataURL("image/png");
      wrapper.append(image);
      printDocument.body.append(wrapper);
      return image;
    });

    await Promise.all(images.map((image) => image.decode()));
    printWindow.addEventListener("afterprint", () => printFrame.remove(), { once: true });
    printWindow.print();
  } catch (error) {
    printFrame.remove();
    throw error;
  }
}

export async function downloadTransactionDocx(model: TransactionDocumentModel) {
  const border = { style: BorderStyle.SINGLE, size: 8, color: BORDER };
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
      children: [new TextRun({ text: `TIN: ${model.tin}`, color: MUTED, size: 16 })],
      spacing: { after: 100 },
    }),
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
    ...(model.title === "Tax Invoice" || model.title === "Delivery Note"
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
          ...(model.title === "Tax Invoice"
            ? [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Client TIN: ${model.recipientTin || "Not provided"}`,
                    }),
                  ],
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
    ...(model.title !== "Tax Invoice" && model.attention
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
    ...(["Quotation", "Tax Invoice", "Local Purchase Order", "Purchase Order"].includes(
      model.title,
    ) && model.termsConditions.length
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
    ...(model.title === "Tax Invoice"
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
          ].map(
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
    ...(["Local Purchase Order", "Purchase Order"].includes(model.title)
      ? (() => {
          const signatureBase64 = model.signatureDataUrl?.split(",")[1];
          const children: Paragraph[] = [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: "AUTHORISED BY", bold: true, color: RED })],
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
          else
            children.push(
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                text: "________________________________",
                spacing: { before: 400 },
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
                        children: [
                          new TextRun({
                            text: ["Tax Invoice", "Delivery Note"].includes(model.title)
                              ? `RECEIVED ON BEHALF OF ${model.counterparty}`
                              : "RECEIVED BY",
                            bold: true,
                            color: RED,
                          }),
                        ],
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
                          children: [
                            new TextRun({
                              text: ["Tax Invoice", "Delivery Note"].includes(model.title)
                                ? `SUBMITTED ON BEHALF OF ${model.companyName}`
                                : "SUBMITTED BY",
                              bold: true,
                              color: RED,
                            }),
                          ],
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
                      else if (
                        ["Tax Invoice", "Delivery Note"].includes(model.title) ||
                        model.signerName
                      )
                        children.push(
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            text: "________________________________",
                            spacing: { before: 400 },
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
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextWatermark({
                    text: "ISO 9001:2015 Certified",
                    font: "Arial",
                    fontSize: 28,
                    bold: true,
                    color: "77A889",
                    opacity: 0.18,
                    layout: "diagonal",
                  }),
                ],
              }),
            ],
          }),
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
                alignment: AlignmentType.CENTER,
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
