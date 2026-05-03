const { GoogleGenAI } = require('@google/genai');
const db = require('../config/db');

// Initialize Gemini client
// Note: Requires GEMINI_API_KEY environment variable to be set
const ai = new GoogleGenAI({});

/**
 * Generate an AI assessment for an innovation application
 * @param {Object} application - The application data
 * @returns {Promise<Object>} The structured assessment
 */
async function generateAssessment(application) {
  try {
    const prompt = `
You are an expert Innovation Assessment Agent for Addis Ababa Science and Technology University (AASTU).
You are evaluating a student innovation project proposal.
Please evaluate the following application based on four criteria: Novelty, Feasibility, Market Potential, and Team Capability.
Score each criterion from 1 to 10 (10 being exceptional).
Provide brief, constructive feedback for each criterion, and a final overall recommendation.

Project Title: ${application.project_title}
Short Summary: ${application.short_summary}
Background/Justification: ${application.background_justification}
General Objective: ${application.general_objective}
Specific Objectives: ${application.specific_objectives}
Application Area: ${application.application_area}
Methodology/Proposed Solution: ${application.methodology}
Expected Output: ${application.expected_output}
Timeline/Workplan: ${application.timeline_workplan}
Budget/Materials: ${application.budget_materials}
Applicant Dept: ${application.department}
Applicant Year: ${application.year_of_study}

Respond strictly in valid JSON format with the following structure:
{
  "scores": {
    "novelty": <int 1-10>,
    "feasibility": <int 1-10>,
    "market_potential": <int 1-10>,
    "team_capability": <int 1-10>
  },
  "overall_score_out_of_40": <int>,
  "feedback": {
    "novelty": "<string>",
    "feasibility": "<string>",
    "market_potential": "<string>",
    "team_capability": "<string>"
  },
  "overall_feedback": "<string>",
  "recommendation": "<string: 'approve', 'reject', or 'revision_requested'>"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const assessmentResult = JSON.parse(response.text);
    return assessmentResult;
  } catch (error) {
    console.error('AI Assessment Error:', error);
    // Return a fallback response in case of API failure or if GEMINI_API_KEY is missing
    return {
      scores: { novelty: 5, feasibility: 5, market_potential: 5, team_capability: 5 },
      overall_score_out_of_40: 20,
      feedback: {
        novelty: "AI assessment failed. Needs manual review.",
        feasibility: "AI assessment failed. Needs manual review.",
        market_potential: "AI assessment failed. Needs manual review.",
        team_capability: "AI assessment failed. Needs manual review."
      },
      overall_feedback: "The AI agent could not process this application at this time. Please proceed with manual evaluation.",
      recommendation: "revision_requested",
      error: error.message
    };
  }
}

module.exports = {
  generateAssessment
};
