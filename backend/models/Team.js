import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    kind: { type: String, enum: ['team', 'channel'], default: 'team' },
    category: {
      type: String,
      enum: ['department', 'project', 'mandatory', 'general'],
      default: 'project'
    },
    visibility: { type: String, enum: ['public', 'private'], default: 'public' },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    parentTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    owners: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    previousOwnerName: { type: String, default: '', trim: true, maxlength: 120 },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    mandatory: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    collection: 'Teams',
    timestamps: true
  }
);

teamSchema.index({ kind: 1, archived: 1, visibility: 1 });
teamSchema.index({ owners: 1 });
teamSchema.index({ name: 1 });

const Team = mongoose.model('Team', teamSchema);
export default Team;
