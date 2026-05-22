import express from 'express';
import multer from 'multer';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import service functions
import { processPrescriptionImage } from './utils/geminiOCR.js';
import { extractPrescriptionDetails } from './utils/prescriptionDetailsExtractor.js';
import { uploadToCloudinary } from "./utils/cloudinaryService.js";
import { connectDatabase } from "./utils/db.js";
import Prescription from "./models/prescription.js";
import DietPlan from "./models/dietPlan.js";
import { createEmbeddingAndStore, queryRelevantPrescriptions } from "./utils/pineconeService.js";
import { generateChatResponse, generateDietPlanResponse } from "./utils/chatResponder.js";
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from './models/user.js';

console.log("🟢 Running server.js from:", import.meta.url);
console.log("🧠 Registering /dietplan/generate route...");
// Resolve project root for .env
const __filename = fileURLToPath(import.meta.url);  
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const port = process.env.PORT || 5000;

// --- Middleware ---
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Origin', 'Accept']
}));

// ❌ Do NOT use express.json() before multer (it breaks multipart uploads)
// ✅ Only use it for non-file routes
app.use(express.json());

// --- Configure Multer (store file in memory) ---
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed!'), false);
    }
    cb(null, true);
  },
});

// --- Helper function ---
async function getPrescriptionDetails(buffer, mimetype, originalname) {
  return extractPrescriptionDetails(buffer, mimetype, originalname);
}

// --- API Endpoint ---
app.post('/analyze', upload.single('prescription'), async (req, res) => {
  try {
    if (!req.file) {
      console.error('❌ No file received in request');
      return res.status(400).json({ success: false, error: 'No file uploaded.' });
    }

    const { buffer, mimetype, originalname } = req.file;
    console.log(`✅ File received: ${originalname} (${mimetype}), size: ${buffer.length} bytes`);

    // Step 1: Upload to Cloudinary (non-fatal)
    let cloudinaryUrl = null;
    try {
      cloudinaryUrl = await uploadToCloudinary(buffer);
      console.log('☁️ Uploaded to Cloudinary:', cloudinaryUrl);
    } catch (cloudErr) {
      console.warn('⚠️ Cloudinary upload failed (continuing anyway):', cloudErr.message);
    }

    // Step 2: OCR with Gemini
    let extractedData = { metadata: {}, page_content: '' };
    try {
      extractedData = await processPrescriptionImage(buffer, mimetype, originalname);
      console.log('🧠 Full OCR extraction done');
    } catch (ocrErr) {
      console.warn('⚠️ OCR extraction failed:', ocrErr.message);
    }

    // Step 3: Extract doctor/hospital details
    let summaryDetails = {};
    try {
      summaryDetails = await getPrescriptionDetails(buffer, mimetype, originalname);
      console.log('📋 Doctor details extraction done');
    } catch (detailErr) {
      console.warn('⚠️ Detail extraction failed:', detailErr.message);
    }

    // Step 4: Store in Pinecone (non-fatal)
    let pineconeRecordId = null;
    try {
      pineconeRecordId = await createEmbeddingAndStore({
        metadata: extractedData.metadata,
        page_content: extractedData.page_content,
        summary: summaryDetails,
      });
    } catch (pineconeError) {
      console.warn("⚠️  Skipping Pinecone storage:", pineconeError.message);
    }

    const response = {
      success: true,
      message: 'Prescription analyzed successfully.',
      metadata: extractedData.metadata || {},
      page_content: extractedData.page_content || '',
      summary: summaryDetails || {},
      cloudinaryUrl,
      sourceFileName:
        summaryDetails?.source_file || extractedData?.metadata?.source_file || originalname,
      pineconeRecordId: pineconeRecordId,
      prescriptionId: null,
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('🔥 Error in /analyze:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'An internal server error occurred.',
    });
  }
});

app.post('/chat', async (req, res) => {
  try {
    const { query } = req.body || {};
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ success: false, error: 'Query text is required.' });
    }

    const matches = await queryRelevantPrescriptions(query, { topK: 3 });
    const context = matches.map((match) => {
      const metadata = match.metadata || {};
      const summary = metadata.summary || {};
      let medicines = metadata.medicines;
      if (!Array.isArray(medicines) && Array.isArray(summary.medicines)) {
        medicines = summary.medicines;
      }
      const normalizedMedicines = Array.isArray(medicines) ? medicines : [];
      return {
        id: match.id,
        score: match.score,
        doctor: summary.doctor || metadata.doctor_name || 'Unknown',
        hospital: summary.hospital || metadata.hospital || 'Unknown',
        diagnosis: metadata.diagnosis || summary.diagnosis || 'Unknown',
        medicines: normalizedMedicines,
        date: metadata.date_iso || metadata.date || metadata.uploaded_at || null,
        page_content: metadata.page_content || summary.page_content || '',
        metadata,
      };
    });

    const answer = await generateChatResponse(query, context);

    res.status(200).json({ success: true, answer, context });
  } catch (error) {
    console.error('🔥 Error handling chat request:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve chat context.' });
  }
});

app.post('/dietplan/generate', async (req, res) => {
  try {
    const { query, filter } = req.body || {};
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ success: false, error: 'Query text is required.' });
    }

    console.log(`🧾 Incoming diet plan query: ${query}`);

    const filterObject = filter && typeof filter === 'object' ? filter : {};
    const matches = await queryRelevantPrescriptions(query, { topK: 5, filter: filterObject });
    const context = matches.map((match) => {
      const metadata = match.metadata || {};
      const summary = metadata.summary || {};
      let medicines = metadata.medicines;
      if (!Array.isArray(medicines) && Array.isArray(summary.medicines)) {
        medicines = summary.medicines;
      }
      const normalizedMedicines = Array.isArray(medicines) ? medicines : [];
      return {
        id: match.id,
        score: match.score,
        doctor: summary.doctor || metadata.doctor_name || 'Unknown',
        hospital: summary.hospital || metadata.hospital || 'Unknown',
        diagnosis: metadata.diagnosis || summary.diagnosis || 'Unknown',
        medicines: normalizedMedicines,
        date: metadata.date_iso || metadata.date || metadata.uploaded_at || null,
        page_content: metadata.page_content || summary.page_content || '',
        metadata,
      };
    });

    const dietResult = await generateDietPlanResponse(query, context);
    const contextIds = context.map((item) => item.id).filter(Boolean);

    res.status(200).json({
      success: true,
      dietPlan: dietResult.plan,
      generatedAt: dietResult.generatedAt,
      context,
      contextIds,
      raw: dietResult.rawOutput,
      notice: dietResult.notice,
    });
  } catch (error) {
    console.error('🔥 Error generating diet plan:', error);
    res.status(500).json({ success: false, error: 'Failed to generate diet plan.' });
  }
});

app.post('/dietplan/save', async (req, res) => {
  try {
    const { query, dietPlan, contextIds, raw } = req.body || {};
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ success: false, error: 'Query text is required.' });
    }
    if (!dietPlan || typeof dietPlan !== 'object') {
      return res.status(400).json({ success: false, error: 'Diet plan payload is required.' });
    }

    const created = await DietPlan.create({
      query,
      diagnosisSummary: dietPlan.diagnosisSummary || '',
      prescriptionContextIds: Array.isArray(contextIds) ? contextIds : [],
      dietPlan: {
        breakfast: dietPlan?.dietPlan?.breakfast || dietPlan.breakfast || '',
        lunch: dietPlan?.dietPlan?.lunch || dietPlan.lunch || '',
        dinner: dietPlan?.dietPlan?.dinner || dietPlan.dinner || '',
        nutrition: dietPlan?.dietPlan?.nutrition || dietPlan.nutrition || '',
      },
      riskSlices: Array.isArray(dietPlan.riskSlices) ? dietPlan.riskSlices : [],
      riskAssessment: dietPlan.riskAssessment || '',
      healthTips: Array.isArray(dietPlan.healthTips) ? dietPlan.healthTips : [],
      rawGeminiResponse: raw || {},
      generatedAt: dietPlan.generatedAt ? new Date(dietPlan.generatedAt) : new Date(),
    });

    res.status(201).json({ success: true, dietPlan: created });
  } catch (error) {
    console.error('🔥 Error saving diet plan:', error);
    res.status(500).json({ success: false, error: 'Failed to save diet plan.' });
  }
});

app.post('/prescriptions', async (req, res) => {
  try {
    const payload = req.body;

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ success: false, error: 'Invalid request body.' });
    }

    const savedPrescription = await Prescription.create({
      hospital: payload.summary?.hospital || payload.hospital || 'Unknown',
      doctor: payload.summary?.doctor || payload.doctor || 'Unknown',
      specialty: payload.summary?.specialty || payload.specialty || 'Unknown',
      summary: payload.summary || {},
      metadata: payload.metadata || {},
      page_content: payload.page_content || '',
      cloudinaryUrl: payload.cloudinaryUrl || '',
      pineconeRecordId: payload.pineconeRecordId || null,
      sourceFileName:
        payload.sourceFileName || payload.summary?.source_file || 'Unknown',
    });

    res.status(201).json({ success: true, prescription: savedPrescription });
  } catch (error) {
    console.error('🔥 Error saving prescription:', error);
    res.status(500).json({ success: false, error: 'Failed to save prescription.' });
  }
});

// --- Diet Advice route (adapter for frontend diet-bot.js) ---
app.post('/diet-advice', async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, error: 'Message text is required.' });
    }

    console.log(`🧾 Incoming diet-advice query: ${message}`);

    const matches = await queryRelevantPrescriptions(message, { topK: 5 });
    const context = matches.map((match) => {
      const metadata = match.metadata || {};
      const summary = metadata.summary || {};
      let medicines = metadata.medicines;
      if (!Array.isArray(medicines) && Array.isArray(summary.medicines)) {
        medicines = summary.medicines;
      }
      const normalizedMedicines = Array.isArray(medicines) ? medicines : [];
      return {
        id: match.id,
        score: match.score,
        doctor: summary.doctor || metadata.doctor_name || 'Unknown',
        hospital: summary.hospital || metadata.hospital || 'Unknown',
        diagnosis: metadata.diagnosis || summary.diagnosis || 'Unknown',
        medicines: normalizedMedicines,
        date: metadata.date_iso || metadata.date || metadata.uploaded_at || null,
        page_content: metadata.page_content || summary.page_content || '',
        metadata,
      };
    });

    const dietResult = await generateDietPlanResponse(message, context);
    const plan = dietResult.plan || {};

    // Build a human-readable response string for the frontend
    let responseText = '';
    if (plan.diagnosisSummary) {
      responseText += `Diagnosis Summary: ${plan.diagnosisSummary}\n\n`;
    }
    if (plan.dietPlan) {
      responseText += `Breakfast: ${plan.dietPlan.breakfast || 'N/A'}\n`;
      responseText += `Lunch: ${plan.dietPlan.lunch || 'N/A'}\n`;
      responseText += `Dinner: ${plan.dietPlan.dinner || 'N/A'}\n`;
      responseText += `Nutrition: ${plan.dietPlan.nutrition || 'N/A'}\n\n`;
    }
    if (plan.riskAssessment) {
      responseText += `Risk Assessment: ${plan.riskAssessment}\n`;
    }
    if (!responseText) {
      responseText = dietResult.notice || 'Diet plan generated. See the panel for details.';
    }

    // Map health tips to the format the frontend expects
    const tips = (plan.healthTips || []).map((tip) => ({
      category: tip.title || 'Wellness',
      content: tip.description || '',
    }));

    res.status(200).json({
      success: true,
      response: responseText.trim(),
      dietPlan: plan.dietPlan || {},
      tips: tips.length > 0 ? tips : null,
    });
  } catch (error) {
    console.error('🔥 Error in /diet-advice:', error);
    res.status(500).json({ success: false, error: 'Failed to generate diet advice.' });
  }
});

// --- Save Diet Plan route (adapter for frontend diet-bot.js) ---
app.post('/save-diet-plan', async (req, res) => {
  try {
    const { query, response, dietPlan, tips, category, createdAt } = req.body || {};
    if (!query) {
      return res.status(400).json({ success: false, error: 'Query text is required.' });
    }

    const created = await DietPlan.create({
      query,
      diagnosisSummary: '',
      prescriptionContextIds: [],
      dietPlan: {
        breakfast: dietPlan?.breakfast || '',
        lunch: dietPlan?.lunch || '',
        dinner: dietPlan?.dinner || '',
        nutrition: dietPlan?.nutrition || '',
      },
      riskSlices: [],
      riskAssessment: '',
      healthTips: Array.isArray(tips)
        ? tips.map((t) => ({ title: t.category || 'Tip', description: t.content || '' }))
        : [],
      rawGeminiResponse: { response, dietPlan, tips },
      generatedAt: createdAt ? new Date(createdAt) : new Date(),
    });

    res.status(201).json({ success: true, dietPlan: created });
  } catch (error) {
    console.error('🔥 Error saving diet plan via /save-diet-plan:', error);
    res.status(500).json({ success: false, error: 'Failed to save diet plan.' });
  }
});

// --- Get Saved Diet Plans route (for frontend saved-diet-plans.js) ---
app.get('/saved-diet-plans', async (req, res) => {
  try {
    const docs = await DietPlan.find().sort({ generatedAt: -1 });
    const plans = docs.map((doc) => ({
      id: doc._id.toString(),
      query: doc.query || '',
      response: doc.rawGeminiResponse?.response || '',
      dietPlan: {
        breakfast: doc.dietPlan?.breakfast || '',
        lunch: doc.dietPlan?.lunch || '',
        dinner: doc.dietPlan?.dinner || '',
        snack: '',
        nutrition: doc.dietPlan?.nutrition || '',
      },
      tips: (doc.healthTips || []).map((t) => ({
        category: t.title || 'Wellness',
        content: t.description || '',
      })),
      category: 'general',
      createdAt: doc.generatedAt || doc.createdAt || new Date(),
    }));

    res.status(200).json({ success: true, dietPlans: plans });
  } catch (error) {
    console.error('🔥 Error fetching saved diet plans:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch diet plans.' });
  }
});

// Alias route
app.get('/dietplan/saved', async (req, res) => {
  try {
    const docs = await DietPlan.find().sort({ generatedAt: -1 });
    const plans = docs.map((doc) => ({
      id: doc._id.toString(),
      query: doc.query || '',
      response: doc.rawGeminiResponse?.response || '',
      dietPlan: {
        breakfast: doc.dietPlan?.breakfast || '',
        lunch: doc.dietPlan?.lunch || '',
        dinner: doc.dietPlan?.dinner || '',
        snack: '',
        nutrition: doc.dietPlan?.nutrition || '',
      },
      tips: (doc.healthTips || []).map((t) => ({
        category: t.title || 'Wellness',
        content: t.description || '',
      })),
      category: 'general',
      createdAt: doc.generatedAt || doc.createdAt || new Date(),
    }));

    res.status(200).json({ success: true, dietPlans: plans });
  } catch (error) {
    console.error('🔥 Error fetching saved diet plans:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch diet plans.' });
  }
});

// --- Health route ---
app.get('/', (req, res) => {
  res.send('✅ Backend is running and ready to receive uploads.');
});

// --- Auth Routes ---
app.post('/auth/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ success: false, error: 'All fields are required.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'User already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      username,
      email,
      password: hashedPassword
    });

    await newUser.save();
    res.status(201).json({ success: true, message: 'User created successfully.' });
  } catch (error) {
    console.error('🔥 Signup error:', error);
    res.status(500).json({ success: false, error: 'Failed to create user.' });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, error: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, error: 'Invalid credentials.' });
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET || 'fallback_secret',
      { expiresIn: '24h' }
    );

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    console.error('🔥 Login error:', error);
    res.status(500).json({ success: false, error: 'Server error during login.' });
  }
});

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ success: false, error: 'Access denied.' });

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret', (err, user) => {
    if (err) return res.status(403).json({ success: false, error: 'Invalid token.' });
    req.user = user;
    next();
  });
};


app.get('/prescriptions', async (req, res) => {
  try {
    const docs = await Prescription.find().sort({ createdAt: -1 });
    const payload = docs.map(doc => ({
      id: doc._id,
      hospital: doc.hospital || 'Unknown',
      doctor: doc.doctor || 'Unknown',
      specialty: doc.specialty || 'Unknown',
      cloudinaryUrl: doc.cloudinaryUrl || '',
      summary: doc.summary || {},
      metadata: doc.metadata || {},
      page_content: doc.page_content || '',
      sourceFileName: doc.sourceFileName || '',
      pineconeRecordId: doc.pineconeRecordId || null,
      createdAt: doc.createdAt,
    }));
    res.status(200).json({ success: true, prescriptions: payload });
  } catch (error) {
    console.error('🔥 Error fetching prescriptions:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch prescriptions.' });
  }
});

// --- Start Server ---
async function startServer() {
  try {
    await connectDatabase();
  } catch (dbError) {
    console.error('⚠️  Continuing without MongoDB connection. Set MONGODB_URI if persistence is required.');
  }

  app.listen(port, () => {
    console.log(`🚀 Server is running at http://localhost:${port}`);
  });
}

startServer();
