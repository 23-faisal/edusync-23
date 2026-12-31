import { can } from "@/lib/auth/permissions";
import { getOptionalUser } from "@/lib/auth/session";
import {
  getAuthorizedReceipt,
  getAuthorizedReceiptGlobal,
} from "@/lib/portal/queries";
import { buildReceiptPdf, getReceiptPdfFilename } from "@/lib/receipts/pdf";
import { getOptionalSchoolContext } from "@/lib/schools/context";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOptionalUser();

  if (!user) {
    return new Response("Sign in to download receipts.", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  if (!can(user, "finance.receipt.download")) {
    return new Response("You do not have permission to download receipts.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { id } = await params;
  const context = await getOptionalSchoolContext();
  let receipt = context
    ? await getAuthorizedReceipt(
        context.schoolId,
        { id: user.id, role: user.role },
        id,
      )
    : null;

  if (!receipt && user.role === "super_admin") {
    receipt = await getAuthorizedReceiptGlobal(
      { id: user.id, role: user.role },
      id,
    );
  }

  if (!receipt) {
    return new Response("Receipt not found.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const pdf = buildReceiptPdf(receipt);
  const filename = getReceiptPdfFilename(receipt.receiptNumber);
  const body = new ArrayBuffer(pdf.byteLength);
  new Uint8Array(body).set(pdf);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
