import dotenv from "dotenv";
import { z } from "zod";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TavilySearch } from "@langchain/tavily";
import { HumanMessage } from "@langchain/core/messages";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda } from "@langchain/core/runnables";

dotenv.config();

const llm = new ChatGoogleGenerativeAI({
    model: "gemini-2.0-flash",
    apiKey: process.env.GEMINI_API_KEY,
    maxOutputTokens: 2048,
});

const QuerySchema = z.object({
    productType: z.string().min(1, "productType is required"),
    budget: z.string().optional().nullable(),
    purpose: z.string().optional().nullable(),
    requirements: z.array(z.string()).optional().nullable()
});

const llmJson = llm.withStructuredOutput(QuerySchema);

const normalizeText = async (text) => {
    try {
        const s = text.trim().toLowerCase();
        if (/(mobile|smart ?phone|phone|android|ios|iphone)/.test(s)) return "smartphone";
        if (/(laptop|notebook|ultrabook|macbook)/.test(s)) return "laptop";
        if (/(tablet|ipad)/.test(s)) return "tablet";
        if (/(earbuds|ear phones|headphones)/.test(s)) return "earbuds";
        return s;
    } catch (error) {
        console.error("Error normalizing text:", error);
        return text.trim();
    }
};

const parseNumericBudget = async (raw) => {
    try {
        if (!raw) return null;
        const cleaned = raw.replace(/[,₹$]/g, "").toLowerCase();
        const kMatch = cleaned.match(/(\d+)\s*k/);
        if (kMatch) return Number(kMatch[1]) * 1000;
        const num = cleaned.match(/\d+(\.\d+)?/);
        return num ? Number(num[0]) : null;
    } catch (error) {
        console.error("Error parsing budget:", error);
        return null;
    }
}

const analyseQuery = async (query) => {
    try {
        const prompt =
            `
            You are an expert product recommendation assistant. Extract the following details from the user's query:
            Extract shopping intent from the user query.
            Return:
            - productType (string)
            - budget (string, optional)
            - purpose (string, optional)
            - requirements (string[], optional)
            `;

        const response = await llmJson.invoke(`${prompt}\nUser Query: ${query}`);
        const productType = await normalizeText(response.productType);
        const budgetNum = await parseNumericBudget(response.budget);
        return {
            productType,
            purpose: response.purpose || null,
            budget: response.budget || null,
            budgetNum,
            requirements: response.requirements || []
        };
    } catch (error) {
        console.error("Error analysing query:", error);
        return null;
    }
};

const buildTavilyQuery = async ({ productType, purpose, budgetNum, requirements }) => {
    const parts = [];

    if (budgetNum) {
        const currency = "INR";
        parts.push(`best ${productType} under ${budgetNum} ${currency}`);
    } else {
        parts.push(`best ${productType}`);
    }

    if (purpose) parts.push(`for ${purpose}`);
    if (requirements?.length) parts.push(`with ${requirements.join(" and ")}`);

    parts.push("review comparison");

    return parts.join(" ");
};


const main = async () => {
    try {
        const userQuery = "Looking for a budget mobile for gaming and casuality, with good battery life and storage under 20k.";

        const parsed = await analyseQuery(userQuery);
        if (!parsed) {
            console.error("Failed to parse user query.");
            return;
        }
        console.log("Filtered Query:", parsed);

        const searchQuery = await buildTavilyQuery(parsed);
        console.log("Tavily search query:", searchQuery);

        const tavilyTool = new TavilySearch({
            maxResults: 20,
            topic: "general",
            searchDepth: "basic",
        });

        const prompt = ChatPromptTemplate.fromMessages([
            ["system", "You are an expert product recommendation assistant. Your task is to analyze the provided search results and identify the top 5 best smartphones that meet the user's criteria. Focus on performance, battery life, and storage capacity. Extract key specifications and provide a brief summary for each recommendation."],
            ["placeholder", "{messages}"],
        ]);
        const llmWithTools = llm.bindTools([tavilyTool]);

        const searchChain = RunnableLambda.from(async (userInput, config) => {
            const humanMessage = new HumanMessage(userInput);
            const aiMsg = await llmWithTools.invoke(
                [humanMessage],
                config
            );

            if (aiMsg.tool_calls.length > 0) {
                const toolMsgs = await tavilyTool.batch(aiMsg.tool_calls, config);
                return {
                    originalQuery: userInput,
                    searchResults: toolMsgs
                };
            } else {
                return {
                    originalQuery: userInput,
                    searchResults: null
                };
            }
        });

        const analysisChain = prompt.pipe(llm);

        const { originalQuery, searchResults } = await searchChain.invoke(searchQuery);

        const formattedResults = searchResults.map(result => {
            return `Title: ${result.name}\nURL: ${result.url}\nContent: ${result.content}\n\n---\n\n`;
        }).join('');

        console.log("Formatted Search Results:");
        console.log(formattedResults);
        const finalRecommendation = await analysisChain.invoke({
            messages: [
                new HumanMessage(`Analyze the following search results to recommend the top 5 products for my request: ${originalQuery}\n\nSearch Results:\n${formattedResults}`),
            ],
        });

        console.log("Final Recommendation:");
        console.log(finalRecommendation.content);

    } catch (error) {
        console.error("Error in main:", error);
    }
}

main();