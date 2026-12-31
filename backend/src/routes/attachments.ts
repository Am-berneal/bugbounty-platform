import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { PDFParse } from "pdf-parse";
import { db, newId } from "../db";
import { requireAuth, AuthedRequest } from "../middleware/auth";

const router = Router();

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// The on-disk extension is derived from the *validated* mimetype, never from the
// client-supplied original filename — path.extname() on an attacker-controlled
// name (e.g. "a.png/../../../../etc/cron.d/x") can smuggle "/" and ".." straight
// into the stored filename, letting multer write the upload outside UPLOAD_DIR.
const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "text/plain": ".txt",
};
const ALLOWED_MIME = new Set(Object.keys(EXT_BY_MIME));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      const safeExt = EXT_BY_MIME[file.mimetype] ?? "";
      cb(null, `${newId("att")}${safeExt}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error("Unsupported file type. Allowed: PDF, PNG, JPEG, GIF, WEBP, TXT."));
    }
    cb(null, true);
  },
});

function reportAccess(reportId: string, user: { id: string; role: string }) {
  const report = db
    .prepare(
      `SELECT r.*, p.companyUserId FROM reports r JOIN programs p ON p.id = r.programId WHERE r.id = ?`
    )
    .get(reportId) as any;
  if (!report) return { report: null, allowed: false };
  const allowed = user.role === "ADMIN" || report.hackerId === user.id || report.companyUserId === user.id;
  return { report, allowed };
}

router.post("/:reportId/attachments", requireAuth, (req: AuthedRequest, res) => {
  const { report, allowed } = reportAccess(String(req.params.reportId), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not have access to this report" });

  upload.single("file")(req, res, async (err: any) => {
    if (err) return res.status(400).json({ error: err.message || "Upload failed" });
    if (!req.file) return res.status(400).json({ error: "No file uploaded (field name must be 'file')" });

    let extractedText: string | null = null;
    if (req.file.mimetype === "application/pdf") {
      try {
        const buffer = fs.readFileSync(req.file.path);
        const parser = new PDFParse({ data: buffer });
        const result = await parser.getText();
        extractedText = result.text?.slice(0, 20000) || null;
        await parser.destroy();
      } catch (e) {
        extractedText = null; // non-fatal: keep the file even if text extraction fails
      }
    } else if (req.file.mimetype === "text/plain") {
      extractedText = fs.readFileSync(req.file.path, "utf-8").slice(0, 20000);
    }

    const id = newId("att");
    db.prepare(
      `INSERT INTO attachments (id, reportId, uploadedById, filename, mimetype, sizeBytes, storagePath, extractedText)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(req.params.reportId),
      req.user!.id,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      req.file.filename,
      extractedText
    );

    const row = db
      .prepare(
        `SELECT id, reportId, filename, mimetype, sizeBytes, extractedText, createdAt FROM attachments WHERE id = ?`
      )
      .get(id);
    res.status(201).json(row);
  });
});

router.get("/:reportId/attachments/:attachmentId/download", requireAuth, (req: AuthedRequest, res) => {
  const { report, allowed } = reportAccess(String(req.params.reportId), req.user!);
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (!allowed) return res.status(403).json({ error: "You do not have access to this report" });

  const attachment = db
    .prepare(`SELECT * FROM attachments WHERE id = ? AND reportId = ?`)
    .get(String(req.params.attachmentId), String(req.params.reportId)) as any;
  if (!attachment) return res.status(404).json({ error: "Attachment not found" });

  const filePath = path.join(UPLOAD_DIR, attachment.storagePath);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File missing on server" });
  res.download(filePath, attachment.filename);
});

export default router;
