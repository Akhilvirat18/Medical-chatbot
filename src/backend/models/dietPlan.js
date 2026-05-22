import mongoose from "mongoose";



const riskSliceSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    value: { type: Number, required: true },
  },
  { _id: false }
);

const tipSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
  },
  { _id: false }
);

const dietPlanSchema = new mongoose.Schema(
  {
    query: { type: String, required: true },
    diagnosisSummary: { type: String, default: "" },
    prescriptionContextIds: { type: [String], default: [] },
    dietPlan: {
      breakfast: { type: String, default: "" },
      lunch: { type: String, default: "" },
      dinner: { type: String, default: "" },
      nutrition: { type: String, default: "" },
    },
    riskSlices: { type: [riskSliceSchema], default: [] },
    riskAssessment: { type: String, default: "" },
    healthTips: { type: [tipSchema], default: [] },
    rawGeminiResponse: { type: mongoose.Schema.Types.Mixed, default: {} },
    generatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.DietPlan || mongoose.model("DietPlan", dietPlanSchema);
