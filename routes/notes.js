const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const mongoose = require("mongoose");
const CourseNote = require("../models/CourseNote");
const Course = require("../models/Course");
const { requireAdminApi } = require("../middleware/requireAdminApi");

const router = express.Router();

const uploadsDir = path.join(__dirname, "..", "uploads", "pdfs");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}.pdf`);
  },
});

const pdfOnly = (req, file, cb) => {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (ext !== ".pdf") {
    return cb(new Error("Only PDF files are allowed (.pdf extension)"));
  }
  const mimeOk =
    !file.mimetype ||
    file.mimetype === "application/pdf" ||
    file.mimetype === "application/x-pdf" ||
    file.mimetype === "application/octet-stream";
  if (!mimeOk) {
    return cb(new Error("Only PDF files are allowed"));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter: pdfOnly,
  limits: { fileSize: 20 * 1024 * 1024 },
});

function publicFileUrl(req, storedName) {
  const base =
    process.env.PUBLIC_API_URL?.replace(/\/$/, "") ||
    `${req.protocol}://${req.get("host")}`;
  return `${base}/uploads/pdfs/${storedName}`;
}

function uploadedDiskPath(req) {
  if (!req.file) return null;
  if (req.file.path) return req.file.path;
  if (req.file.filename) return path.join(uploadsDir, req.file.filename);
  return null;
}

function removeUploadedFile(req) {
  const p = uploadedDiskPath(req);
  if (p) fs.unlink(p, () => {});
}

router.get("/", async (req, res) => {
  try {
    const { courseId } = req.query;
    const filter = courseId ? { courseId } : {};
    const notes = await CourseNote.find(filter)
      .sort({ createdAt: -1 })
      .populate("courseId", "title")
      .lean();
    res.json(notes);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post(
  "/",
  requireAdminApi,
  (req, res, next) => {
    upload.single("pdf")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ message: err.message });
      }
      if (err) {
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) {
        removeUploadedFile(req);
        return res
          .status(503)
          .json({ message: "Database unavailable. Try again in a moment." });
      }

      const title = (req.body.title || "").trim();
      const courseIdRaw = req.body.courseId;
      const courseId = Array.isArray(courseIdRaw)
        ? (courseIdRaw[0] || "").toString().trim()
        : (courseIdRaw || "").toString().trim();

      if (!title) {
        removeUploadedFile(req);
        return res.status(400).json({ message: "Title is required" });
      }
      if (!courseId) {
        removeUploadedFile(req);
        return res.status(400).json({ message: "courseId is required" });
      }
      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        removeUploadedFile(req);
        return res.status(400).json({ message: "Invalid course id" });
      }

      const course = await Course.findById(courseId);
      if (!course) {
        removeUploadedFile(req);
        return res.status(404).json({ message: "Course not found" });
      }
      if (!req.file) {
        return res.status(400).json({ message: "PDF file is required" });
      }

      const note = await CourseNote.create({
        title,
        courseId: new mongoose.Types.ObjectId(courseId),
        fileUrl: publicFileUrl(req, req.file.filename),
        storedFileName: req.file.filename,
        originalFileName: req.file.originalname || "",
      });

      res.status(201).json(note);
    } catch (err) {
      removeUploadedFile(req);
      res.status(500).json({ message: err.message });
    }
  }
);

router.put(
  "/:id",
  requireAdminApi,
  (req, res, next) => {
    upload.single("pdf")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ message: err.message });
      }
      if (err) {
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const note = await CourseNote.findById(req.params.id);
      if (!note) {
        removeUploadedFile(req);
        return res.status(404).json({ message: "Note not found" });
      }

      const nextTitle = (req.body.title || "").toString().trim();
      if (!nextTitle) {
        removeUploadedFile(req);
        return res.status(400).json({ message: "Title is required" });
      }

      note.title = nextTitle;

      if (req.file) {
        const oldPath = path.join(uploadsDir, note.storedFileName);
        note.storedFileName = req.file.filename;
        note.originalFileName = req.file.originalname || "";
        note.fileUrl = publicFileUrl(req, req.file.filename);
        fs.unlink(oldPath, () => {});
      }

      await note.save();
      res.json(note);
    } catch (err) {
      removeUploadedFile(req);
      res.status(500).json({ message: err.message });
    }
  }
);

router.delete("/:id", requireAdminApi, async (req, res) => {
  try {
    const note = await CourseNote.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ message: "Note not found" });
    }
    const filePath = path.join(uploadsDir, note.storedFileName);
    await CourseNote.deleteOne({ _id: note._id });
    fs.unlink(filePath, () => {});
    res.json({ message: "PDF note deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
