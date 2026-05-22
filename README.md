# 🏥 Medical RAG Chatbot

A comprehensive medical document intelligence platform that combines prescription analysis, AI-powered chat, and personalized diet planning using Retrieval-Augmented Generation (RAG) technology.

## 🌟 Features

### 📋 Prescription Analysis
- **Image OCR Processing**: Extract text and structured data from prescription images using Gemini Vision API
- **Doctor & Hospital Extraction**: Automatically identify doctor names, hospitals, and medical specialties
- **Medicine Information**: Parse and extract medicine names, dosages, and other prescription details
- **Cloudinary Integration**: Upload and store prescription images in the cloud

### 💬 Intelligent Chat
- **RAG-based Retrieval**: Query relevant prescriptions using Pinecone vector database
- **Context-Aware Responses**: Generate intelligent answers based on prescription context using Gemini API
- **Medical Knowledge**: Leverage extracted prescription data to provide informed responses

### 🥗 Diet Planning
- **Personalized Recommendations**: Generate customized diet plans based on diagnosis and medications
- **Comprehensive Nutrition**: Provides breakfast, lunch, dinner, and nutrition recommendations
- **Health Risk Assessment**: Identifies health risks and provides actionable health tips
- **Persistent Storage**: Save and retrieve generated diet plans from MongoDB

## 📁 Project Structure

```
medical-rag-chatbot/
├── src/
│   ├── backend/
│   │   ├── server.js                 # Express server & API endpoints
│   │   ├── package.json              # Node dependencies
│   │   ├── serviceAccountKey.json    # Firebase credentials
│   │   ├── models/
│   │   │   ├── dietPlan.js          # MongoDB schema for diet plans
│   │   │   └── prescription.js       # MongoDB schema for prescriptions
│   │   └── utils/
│   │       ├── chatResponder.js      # Gemini-based chat response generation
│   │       ├── cloudinaryService.js  # Cloudinary upload service
│   │       ├── db.js                 # MongoDB connection
│   │       ├── geminiOCR.js          # Gemini Vision API for OCR
│   │       ├── pineconeService.js    # Pinecone vector DB operations
│   │       └── prescriptionDetailsExtractor.js # Extract doctor/hospital details
│   └── frontend/
│       ├── index.html                # Main landing page
│       ├── frontpage.html            # Welcome page
│       ├── ai-chat.html              # Chat interface
│       ├── diet.html                 # Diet plan generator
│       ├── medical records.html      # Prescription upload
│       ├── medicine-reminder.html    # Medicine reminder feature
│       ├── saved-diet-plans.html     # View saved diet plans
│       ├── viewuploadedprescription.html # View uploaded prescriptions
│       ├── app.js                    # Frontend main app logic
│       ├── chat.js                   # Chat page logic
│       ├── diet-bot.js               # Diet plan logic
│       ├── medicine-script.js        # Medicine reminder logic
│       ├── saved-diet-plans.js       # Saved diet plans logic
│       ├── styles.css                # Main styles
│       ├── styles1.css               # Additional styles
│       ├── diet-styles.css           # Diet page styles
│       └── medicine-styles.css       # Medicine reminder styles
├── src/
│   ├── __init__.py                   # Python package init
│   ├── helper.py                     # Python helper utilities
│   └── prompt.py                     # Prompt templates
└── README.md                         # This file
```

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v14 or higher)
- **MongoDB** (for persistent storage)
- **Python** (v3.8 or higher, optional)
- API Keys:
  - Google Gemini API
  - Pinecone Vector DB API
  - Cloudinary Account
  - Firebase Service Account

### Backend Setup

1. **Install Dependencies**
   ```bash
   cd src/backend
   npm install
   ```

2. **Environment Configuration**
   Create a `.env` file in the project root:
   ```env
   PORT=5000
   MONGODB_URI=<your-mongodb-connection-string>
   GEMINI_API_KEY=<your-gemini-api-key>
   PINECONE_API_KEY=<your-pinecone-api-key>
   PINECONE_ENVIRONMENT=<your-pinecone-environment>
   PINECONE_INDEX=<your-pinecone-index>
   CLOUDINARY_CLOUD_NAME=<your-cloudinary-name>
   CLOUDINARY_API_KEY=<your-cloudinary-api-key>
   CLOUDINARY_API_SECRET=<your-cloudinary-api-secret>
   ```

3. **Add Firebase Credentials**
   Place your `serviceAccountKey.json` in `src/backend/`

4. **Start the Backend Server**
   ```bash
   npm start
   ```
   Server will run on `http://localhost:5000`

### Frontend Setup

1. **Open Frontend**
   - Open any HTML file from `src/frontend/` in a web browser
   - Or use a local web server:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node (http-server)
   npx http-server src/frontend
   ```

## 📡 API Endpoints

### POST `/analyze`
Analyze a prescription image and extract data.
- **Request**: Multipart form with image file
- **Response**: 
  ```json
  {
    "success": true,
    "metadata": { /* OCR extracted data */ },
    "page_content": "Full OCR text",
    "summary": { /* Doctor, hospital details */ },
    "cloudinaryUrl": "https://...",
    "pineconeRecordId": "id-123",
    "sourceFileName": "prescription.jpg"
  }
  ```

### POST `/chat`
Generate AI response based on query and prescription context.
- **Request**: 
  ```json
  {
    "query": "What medicines am I taking?"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "answer": "Based on your prescriptions...",
    "context": [/* relevant prescriptions */]
  }
  ```

### POST `/diet-advice`
Generate a personalized diet plan and answer diet-related queries.
- **Request**:
  ```json
  {
    "message": "Generate diet plan for diabetes"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "response": "...",
    "dietPlan": {
      "breakfast": "...",
      "lunch": "...",
      "dinner": "...",
      "nutrition": "..."
    },
    "tips": [
      { "category": "...", "content": "..." }
    ]
  }
  ```

### POST `/save-diet-plan`
Save a generated diet plan.
- **Request**: Diet plan object returned from `/diet-advice`
- **Response**: Saved diet plan document

### GET `/saved-diet-plans`
Retrieve all saved diet plans.
- **Response**:
  ```json
  {
    "success": true,
    "dietPlans": [/* array of saved diet plans */]
  }
  ```

### GET `/prescriptions`
Retrieve all uploaded prescriptions.
- **Response**:
  ```json
  {
    "success": true,
    "prescriptions": [/* array of prescriptions */]
  }
  ```

### POST `/prescriptions`
Save prescription metadata to database.
- **Request**: Prescription data object
- **Response**: Saved prescription document

## 🛠️ Technology Stack

### Backend
- **Framework**: Express.js
- **OCR**: Google Gemini Vision API
- **Vector DB**: Pinecone
- **Database**: MongoDB
- **File Storage**: Cloudinary
- **AI/LLM**: Google Gemini API
- **File Upload**: Multer

### Frontend
- **HTML5/CSS3/JavaScript**
- **Responsive Design**
- **Vanilla JavaScript** (no framework dependencies)

### Python
- Helper utilities and prompt management

## 🔄 Workflow

1. **Upload Prescription**
   - User uploads a prescription image via the frontend
   - Image is sent to `/analyze` endpoint

2. **Process & Store**
   - Gemini Vision API extracts text and structured data
   - Image is uploaded to Cloudinary
   - Data is embedded and stored in Pinecone

3. **Query & Retrieve**
   - User asks questions via chat or diet planning
   - Relevant prescriptions are retrieved from Pinecone
   - Context is used to generate accurate responses

4. **Generate Responses**
   - Gemini API generates contextual responses
   - For diet plans, detailed recommendations are provided
   - Results can be saved to MongoDB for persistence

## 📝 Key Functions

### Prescription Analysis
- `processPrescriptionImage()` - OCR extraction using Gemini
- `extractPrescriptionDetails()` - Parse structured information
- `uploadToCloudinary()` - Store images in cloud

### Vector Database
- `createEmbeddingAndStore()` - Create embeddings and store in Pinecone
- `queryRelevantPrescriptions()` - Retrieve relevant prescriptions using similarity search

### AI Responses
- `generateChatResponse()` - Generate chat responses with context
- `generateDietPlanResponse()` - Create personalized diet plans

### Database
- `connectDatabase()` - MongoDB connection initialization
- `Prescription.create()` - Save prescription data
- `DietPlan.create()` - Save diet plan data

## ⚙️ Configuration

### Multer Settings
- **Storage**: In-memory storage
- **File Size Limit**: 10MB
- **Allowed Types**: Image files only

### CORS Settings
- **Origin**: Allow all (`*`)
- **Methods**: GET, POST
- **Headers**: Content-Type

### Server
- **Default Port**: 5000
- **Environment Variable**: `PORT`

## 🔐 Security Notes

- Always use environment variables for sensitive credentials
- Never commit `.env` or `serviceAccountKey.json` files
- Add proper input validation and error handling
- Implement authentication/authorization before production

## 📚 Dependencies

See `src/backend/package.json` for complete list:
- express
- multer
- cors
- dotenv
- path
- Gemini API SDK
- Pinecone SDK
- Cloudinary SDK
- MongoDB/Mongoose

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Server continues without MongoDB if connection fails
- Check `MONGODB_URI` in `.env`
- Ensure MongoDB service is running

### Pinecone Errors
- Prescription storage in Pinecone is optional
- Errors are logged but don't block the response
- Verify Pinecone credentials and index configuration

### File Upload Issues
- Ensure image size is under 10MB
- Only image files are accepted
- Check Cloudinary credentials for upload failures

## 📖 License

[Add your license here]

## 👥 Contributing

[Add contribution guidelines here]

## 📞 Support

For issues and questions, please refer to individual service documentation:
- [Google Gemini API](https://ai.google.dev/)
- [Pinecone Documentation](https://docs.pinecone.io/)
- [Cloudinary Documentation](https://cloudinary.com/documentation)
- [MongoDB Documentation](https://docs.mongodb.com/)
