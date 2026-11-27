const mongoose = require("mongoose");

mongoose.connection.on("error", error => console.error("MongoDB error:", error.message));
mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));

if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .catch(error => console.error("MongoDB connection failed:", error.message));
} else {
  console.warn("MONGO_URI is not configured.");
}

module.exports = mongoose;
