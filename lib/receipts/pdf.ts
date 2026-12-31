import { formatPaymentTransactionType } from "@/lib/payments/display";
import {
  formatFeeStatus,
  formatPaymentMethod,
  formatPortalAmount,
} from "@/lib/portal/display";
import type { PortalReceipt } from "@/lib/portal/queries";
import { formatSchoolDateTime } from "@/lib/schools/display";

function sanitizePdfText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[^\x20-\x7E\n]/g, "?");
}

function escapePdfText(value: string): string {
  return sanitizePdfText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLine(value: string, maxLength = 88): string[] {
  const clean = sanitizePdfText(value);

  if (clean.length <= maxLength) {
    return [clean];
  }

  const lines: string[] = [];
  let remaining = clean;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf(" ", maxLength);

    if (splitAt < maxLength * 0.5) {
      splitAt = maxLength;
    }

    lines.push(remaining.slice(0, splitAt).trimEnd());
    remaining = remaining.slice(splitAt).trimStart();
  }

  if (remaining.length > 0) {
    lines.push(remaining);
  }

  return lines;
}

function getTransactionTitle(transactionType: string): string {
  if (transactionType === "refund") {
    return "FEE REFUND RECEIPT";
  }

  if (transactionType === "void") {
    return "PAYMENT VOID RECEIPT";
  }

  return "FEE PAYMENT RECEIPT";
}

function getAmountLabel(transactionType: string): string {
  if (transactionType === "refund") {
    return "Amount refunded";
  }

  if (transactionType === "void") {
    return "Amount voided";
  }

  return "Amount paid";
}

export function buildReceiptPdf(receipt: PortalReceipt): Uint8Array {
  const rows: Array<[string, string]> = [
    ["Receipt number", receipt.receiptNumber],
    [
      "Transaction type",
      formatPaymentTransactionType(receipt.transactionType),
    ],
    ["Paid at", formatSchoolDateTime(receipt.paidAt)],
    [
      "Student",
      `${receipt.studentName} (${receipt.admissionNumber})`,
    ],
    [
      "Class and section",
      `${receipt.className ?? "Unassigned"}${
        receipt.sectionName ? ` - Section ${receipt.sectionName}` : ""
      }`,
    ],
    ["Academic session", receipt.academicSessionName],
    ["Fee category", receipt.categoryName],
    ["Fee structure", receipt.structureName],
    ["Invoice number", receipt.invoiceNumber ?? "N/A"],
  ];

  if (receipt.feeAmountDue !== null) {
    rows.push(["Fee amount due", formatPortalAmount(receipt.feeAmountDue)]);
  }

  if (receipt.feeDiscount !== null) {
    rows.push(["Discount", formatPortalAmount(receipt.feeDiscount)]);
  }

  if (receipt.netDue !== null) {
    rows.push(["Net due", formatPortalAmount(receipt.netDue)]);
  }

  rows.push(
    [getAmountLabel(receipt.transactionType), formatPortalAmount(receipt.amount)],
    ["Payment method", formatPaymentMethod(receipt.method)],
    ["Reference", receipt.reference ?? "N/A"],
  );

  if (receipt.relatedReceiptNumber) {
    rows.push(["Original receipt", receipt.relatedReceiptNumber]);
  }

  if (receipt.balanceAfter !== null) {
    rows.push(
      ["Balance after transaction", formatPortalAmount(receipt.balanceAfter)],
    );
  }

  if (receipt.feeStatusAfter) {
    rows.push(["Fee status after", formatFeeStatus(receipt.feeStatusAfter)]);
  }

  if (receipt.recordedByName) {
    rows.push(["Recorded by", receipt.recordedByName]);
  }

  const commands: string[] = [];
  let cursorY = 800;

  const addText = (
    text: string,
    options: {
      font?: "F1" | "F2";
      size?: number;
      x?: number;
      spacing?: number;
    } = {},
  ) => {
    const font = options.font ?? "F1";
    const size = options.size ?? 10;
    const x = options.x ?? 50;
    const spacing = options.spacing ?? 16;

    commands.push(
      `BT /${font} ${size} Tf 1 0 0 1 ${x} ${cursorY} Tm (${escapePdfText(text)}) Tj ET`,
    );
    cursorY -= spacing;
  };

  addText(receipt.schoolName, { font: "F2", size: 18, spacing: 22 });
  addText(`${receipt.schoolCode} - ${getTransactionTitle(receipt.transactionType)}`, {
    font: "F2",
    size: 12,
    spacing: 18,
  });
  commands.push(`0.8 w 50 ${cursorY + 4} m 545 ${cursorY + 4} l S`);
  cursorY -= 14;

  for (const [label, value] of rows) {
    for (const [index, line] of wrapLine(`${label}: ${value}`, 96).entries()) {
      addText(line, {
        font: index === 0 ? "F2" : "F1",
        size: 10,
        spacing: 15,
      });
    }
  }

  if (receipt.notes) {
    cursorY -= 4;
    addText("Notes:", { font: "F2", size: 10, spacing: 15 });

    for (const line of wrapLine(receipt.notes, 96)) {
      addText(line, { size: 10, spacing: 15 });
    }
  }

  cursorY -= 10;
  commands.push(`0.4 w 50 ${cursorY + 4} m 545 ${cursorY + 4} l S`);
  cursorY -= 12;
  addText(
    "System-generated immutable receipt. Please retain this document for your records.",
    { size: 9, spacing: 12 },
  );

  const content = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  const encoder = new TextEncoder();
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const [index, body] of objects.entries()) {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";

  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdf);
}

export function getReceiptPdfFilename(receiptNumber: string): string {
  const safeNumber = receiptNumber.replace(/[^A-Za-z0-9._-]/g, "_") || "receipt";

  return `receipt-${safeNumber}.pdf`;
}
