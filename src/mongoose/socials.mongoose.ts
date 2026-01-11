import mongoose, { Schema, Document } from "mongoose";

export interface ISocial extends Document {
  creatorName: string;
  handle: string;
  platformId: string;
  followersCount: number;
  profileImage: string;
}

const SocialSchema = new Schema<ISocial>(
  {
    creatorName: { type: String, required: true },
    handle: { type: String, required: true, unique: true },
    platformId: { type: String, required: true, unique: true },
    followersCount: { type: Number, required: true },
    profileImage: { type: String, required: true },
  },
  { timestamps: true }
);

export const Social = mongoose.model<ISocial>("Social", SocialSchema);
