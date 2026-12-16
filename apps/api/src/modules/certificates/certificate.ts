import { randomBytes } from "crypto";
import { PDFDocument, PDFFont, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { prisma } from "@lms/db";
import { config } from "../../config";
import { putBuffer } from "../../lib/s3";

const W = 842; // A4 landscape
const H = 595;
const blue = rgb(0.14, 0.34, 0.84);
const ink = rgb(0.11, 0.14, 0.19);

// Standard PDF fonts only support Latin-1, so replace anything else
const safe = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");

export async function issueCertificate(enrollmentId: string) {
  const cert = await prisma.certificate.findUnique({ where: { enrollmentId } });
  if (cert?.pdfKey) return cert;

  const e = await prisma.enrollment.findUniqueOrThrow({
    where: { id: enrollmentId },
    include: { user: true, course: { include: { instructor: true } } },
  });
  if (!e.completedAt) throw new Error("Course is not completed");

  const record = await prisma.certificate.upsert({
    where: { enrollmentId },
    update: {},
    create: { enrollmentId, code: randomBytes(5).toString("hex").toUpperCase() },
  });

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([W, H]);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  const center = (text: string, y: number, size: number, font: PDFFont, color = ink) => {
    const t = safe(text);
    let s = size;
    while (font.widthOfTextAtSize(t, s) > W - 120 && s > 10) s -= 1; // shrink long titles
    page.drawText(t, { x: (W - font.widthOfTextAtSize(t, s)) / 2, y, size: s, font, color });
  };

  page.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: blue, borderWidth: 4 });
  page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: blue, borderWidth: 1 });

  center("CERTIFICATE OF COMPLETION", 440, 34, bold, blue);
  center("This is to certify that", 392, 16, serif);
  center(e.user.name, 338, 38, bold);
  center("has successfully completed the course", 298, 16, serif);
  center(e.course.title, 252, 26, bold);
  center(`Instructor: ${e.course.instructor.name}`, 214, 14, serif);
  center(
    `Issued on ${e.completedAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`,
    190,
    14,
    serif
  );

  const verifyUrl = `${config.WEB_URL}/verify/${record.code}`;
  const qr = await pdf.embedPng(await QRCode.toBuffer(verifyUrl, { margin: 1, width: 220 }));
  page.drawImage(qr, { x: W - 170, y: 62, width: 110, height: 110 });
  page.drawText("Scan to verify", { x: W - 156, y: 48, size: 10, font: sans, color: ink });
  page.drawText(`Certificate ID: ${record.code}`, { x: 60, y: 70, size: 11, font: sans, color: ink });
  page.drawText(safe(verifyUrl), { x: 60, y: 54, size: 9, font: sans, color: rgb(0.4, 0.45, 0.5) });

  const key = `certs/${record.code}.pdf`;
  await putBuffer(key, Buffer.from(await pdf.save()), "application/pdf");
  return prisma.certificate.update({ where: { enrollmentId }, data: { pdfKey: key } });
}