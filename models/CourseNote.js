const mongoose = require("mongoose");

const courseNoteSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: true,
  },
  fileUrl: {
    type: String,
    required: true,
  },
  storedFileName: {
    type: String,
    required: true,
  },
  originalFileName: {
    type: String,
    default: "",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("CourseNote", courseNoteSchema);
