import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
  {
    url: String,
    mime: String,
    originalName: String,
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    fromNumericId: { type: Number, required: true, index: true },
    /** Личка: второй участник */
    toNumericId: { type: Number, default: null, index: true },
    channelSlug: { type: String, default: null, index: true },
    type: {
      type: String,
      enum: ["text", "voice", "video", "file", "call"],
      default: "text",
    },
    text: { type: String, default: "" },
    attachments: { type: [attachmentSchema], default: [] },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

messageSchema.index({ channelSlug: 1, createdAt: -1 });
messageSchema.index(
  { fromNumericId: 1, toNumericId: 1, createdAt: -1 },
  { partialFilterExpression: { channelSlug: null } }
);

export const Message = mongoose.model("Message", messageSchema);
