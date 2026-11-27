const mongoose = require("../server/db");

const Project = mongoose.models.Project || mongoose.model("Project", new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  env: { type: Object, default: {} },
  versions: { type: [Object], default: [] }
}, { timestamps: true }));

module.exports = Project;
