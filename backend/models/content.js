import mongoose from 'mongoose';

const author = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true };

const messageSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    channel: { type: String, default: '#general', trim: true, maxlength: 60 },
    author
  },
  { timestamps: true }
);
messageSchema.index({ createdAt: -1 });
messageSchema.index({ channel: 1, createdAt: -1 });
messageSchema.index({ author: 1, createdAt: -1 });

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
    author
  },
  { timestamps: true }
);
taskSchema.index({ done: 1, createdAt: -1 });
taskSchema.index({ author: 1, createdAt: -1 });

const fileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    size: Number,
    data: { type: Buffer, select: false },
    author
  },
  { timestamps: true }
);
fileSchema.index({ createdAt: -1 });
fileSchema.index({ author: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);
export const Task = mongoose.model('Task', taskSchema);
export const File = mongoose.model('File', fileSchema);
