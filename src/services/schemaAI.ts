import { GoogleGenAI } from "@google/genai";
import { schoolEventsSchema } from "../schema-data";

export class SchemaAIService {
  private ai: GoogleGenAI;
  private model: string = "gemini-3-flash-preview";

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  async generateQuery(prompt: string) {
    const schemaContext = JSON.stringify(schoolEventsSchema, null, 2);
    const systemInstruction = `
      You are an expert SQL DBA. You help users generate SQL queries for the following database schema:
      ${schemaContext}
      
      Rules:
      1. ONLY generate the SQL query.
      2. Use standard SQL (MySQL compatible).
      3. If a query requires joins, use the relationships defined in the schema.
      4. Be concise.
      5. Wrap the SQL code in a markdown block.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      return response.text;
    } catch (error) {
      console.error("Gemini API Error:", error);
      return "Sorry, I couldn't generate a query right now. Please check your connection.";
    }
  }

  async getSchemaInsights() {
    const schemaContext = JSON.stringify(schoolEventsSchema, null, 2);
    const systemInstruction = `
      Analyze the provided schema and provide 3 key structural insights or observations in bullet points.
      Schema: ${schemaContext}
      Keep it brief and technical.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: this.model,
        contents: "Analyze this schema.",
        config: {
          systemInstruction,
        },
      });

      return response.text;
    } catch (error) {
      return "Failed to analyze schema.";
    }
  }
}

export const schemaAI = new SchemaAIService();
