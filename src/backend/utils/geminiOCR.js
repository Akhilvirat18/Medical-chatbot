import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize the Gemini AI client
export async function processPrescriptionImage(imageBuffer, mimeType, originalFilename) {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error("Gemini API key is not configured. Please set GEMINI_API_KEY in the environment.");
    }
    const genAI = new GoogleGenerativeAI(apiKey);

    const base64Image = imageBuffer.toString("base64");
    const prompt = `
      Analyze the medical prescription image.
      Extract the information and return ONLY a single valid JSON object.
      Do not include markdown formatting like \`\`\`json.
      The JSON object must have two top-level keys: "metadata" and "page_content".

      The "metadata" object should contain:
      - patient_id: String (use a placeholder like "P12345" if not present)
      - patient_name: String
      - record_type: "prescription"
      - doctor_name: String (use "Unknown" if not found)
      - date: String in "YYYY-MM-DD" format
      - diagnosis: String summarizing symptoms or reason for visit if it is present tell about diagonis based on medicines prescribed
      - investigation_advice: Array of strings for tests like X-rays or MRIs
      - medicines: Array of objects, each with "name" and "dosage"
      - follow_up_date: String in "YYYY-MM-DD" format
      - advice: Array of strings for non-medicine advice like "Physiotherapy"
      
      The "page_content" should be a single string that is a human-readable summary
      of the entire prescription.
    `;

    const imagePart = { inlineData: { mimeType, data: base64Image } };
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    
    const result = await model.generateContent([prompt, imagePart]);
    const responseText = result.response.text();
    
    console.log("🧾 Extracted JSON string from Gemini:", responseText);
    // Some model variants may wrap the JSON in markdown fences; strip them first
    let cleaned = responseText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    let extractedData;
    try {
      extractedData = JSON.parse(cleaned);
    } catch (_) {
      // Fallback: extract the first JSON object between the first '{' and last '}'
      const start = responseText.indexOf('{');
      const end = responseText.lastIndexOf('}');
      if (start !== -1 && end !== -1 && end > start) {
        const candidate = responseText.slice(start, end + 1);
        extractedData = JSON.parse(candidate);
      } else {
        throw new SyntaxError('Model response did not contain valid JSON object.');
      }
    }

    // Add the source filename to the metadata before returning
    extractedData.metadata.source_file = originalFilename;
    
    return extractedData;

  } catch (error) {
    console.error("❌ Error extracting data from image (raw):", error?.message || error);
    // Return a safe fallback so the upload can still succeed
    return {
      metadata: {
        patient_name: 'Unknown',
        doctor_name: 'Unknown',
        diagnosis: 'Could not extract data from image.',
        medicines: [],
        advice: [],
        investigation_advice: [],
        source_file: originalFilename,
      },
      page_content: '',
    };
  }
}