import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const auth = await requireAuth(["customer", "provider", "admin"]);
  if (!auth.ok) return auth.response;

  const { filename } = await context.params;
  const safeName = path.basename(filename);
  if (safeName !== filename || safeName.includes("..")) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const filePath = path.join(UPLOAD_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { db, user, providerProfile } = auth.ctx;
  if (user.role !== "admin") {
    const matchingInc = db.incidents.find((inc) =>
      inc.media.some(
        (m) => m.storagePath === safeName || m.url.endsWith(`/${safeName}`)
      )
    );

    if (matchingInc) {
      const isCustomerOwner =
        user.role === "customer" && matchingInc.customerId === user.id;
      const isAuthorizedProvider =
        user.role === "provider" &&
        providerProfile &&
        matchingInc.dispatches.some(
          (d) =>
            d.assignedProviderId === providerProfile.id ||
            (d.status === "OFFERED" &&
              d.currentOfferProviderId === providerProfile.id)
        );

      if (!isCustomerOwner && !isAuthorizedProvider) {
        return NextResponse.json(
          { error: "Access denied to attachment" },
          { status: 403 }
        );
      }
    } else if (user.role !== "customer") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(filePath);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
