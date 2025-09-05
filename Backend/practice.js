// console.log("Hello World");

// import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
// import { MemoryVectorStore } from "langchain/vectorstores/memory";
// import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
// import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
// import dotenv from 'dotenv';

// dotenv.config();

// const llm = new ChatGoogleGenerativeAI({
//     model: "gemini-2.0-flash",
//     apiKey: process.env.GEMINI_API_KEY,
//     maxOutputTokens: 2048,
// });

// async function PDFtoText(filePath) {
//     try {
//         const loader = new PDFLoader(filePath);
//         const docs = await loader.load();
//         console.log(`PDF lenght: ${docs.length} characters`);
//         const text = docs.map(doc => doc.pageContent).join('\n');
//         console.log(`Text from PDF: ${text}`);
//         return text;
//     } catch (error) {
//         console.error("Error loading PDF:", error);
//         throw error;
//     }
// }

// async function buildVectorStore(text) {
//     try {
//         const textSplitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 200 });
//         const docs = await textSplitter.createDocuments([text]);

//         const vectorStore = await MemoryVectorStore.fromDocuments(
//             docs,
//             new GoogleGenerativeAIEmbeddings({ apiKey: process.env.GEMINI_API_KEY, model: "models/embedding-001" })
//         );
//         return vectorStore;
//     } catch (error) {
//         console.error("Error building vector store:", error);
//         throw error;
//     }
// }

// async function summarizePDF(text) {
//     try {
//         const prompt = `Summarize the following text:\n\n${text}\n\nSummary:`;
//         const response = await llm.invoke(prompt);
//         console.log("Summary response:", response);
//         return response;
//     } catch (error) {
//         console.error("Error summarizing PDF:", error);
//         throw error;
//     }
// }

// async function queryVectorStore(vectorStore, query) {
//     try {
//         const retrievals = vectorStore.asRetriever(3);
//         const res = await retrievals.invoke(query);
//         const prompt = `Based on the following context, answer the question:\n\nContext: ${res[0].pageContent}\n\nQuestion: ${query}\n\nAnswer:`;
//         const response = await llm.invoke(prompt);
//         console.log("Query response:", response);
//         return response;
//     } catch (error) {
//         console.error("Error querying vector store:", error);
//         throw error;
//     }
// }

// async function main() {
//     try {
//         console.log("Starting PDF processing...");

//         const text = await PDFtoText('./Avinash_Pappala_Resume.pdf');
//         const vectorStore = await buildVectorStore(text);
//         const summary = await summarizePDF(text);
//         console.log("Summary:", summary);

//         const query = "What are the key skills mentioned in the resume?";
//         const answer = await queryVectorStore(vectorStore, query);
//         console.log("Answer for Query:", answer);

//     } catch (error) {
//         console.error("Error while processing resume:", error);
//     }
// }
// main();










// import dotenv from "dotenv"; import axios from "axios"; import { z } from "zod"; import { ChatGoogleGenerativeAI } from "@langchain/google-genai"; import { YoutubeTranscript } from "youtube-transcript"; dotenv.config(); const llm = new ChatGoogleGenerativeAI({ model: "gemini-2.0-flash", apiKey: process.env.GEMINI_API_KEY, maxOutputTokens: 2048, }); const QuerySchema = z.object({ productType: z.string().min(1, "productType is required"), budget: z.string().optional().nullable(), purpose: z.string().optional().nullable(), requirements: z.array(z.string()).optional().nullable() }); const llmJson = llm.withStructuredOutput(QuerySchema); const normalizeText = async (text) => { try { const s = text.trim().toLowerCase(); if (/(mobile|smart ?phone|phone|android|ios|iphone)/.test(s)) return "smartphone"; if (/(laptop|notebook|ultrabook|macbook)/.test(s)) return "laptop"; if (/(tablet|ipad)/.test(s)) return "tablet"; if (/(earbuds|ear phones|headphones)/.test(s)) return "earbuds"; return text.trim(); } catch (error) { console.log("Error normalizing text:", error); return text.trim(); } }; const parseNumericBudget = async (raw) => { try { if (!raw) return null; const cleaned = raw.replace(/[,₹$]/g, "").toLowerCase(); const kMatch = cleaned.match(/(\d+)\s*k/); if (kMatch) return Number(kMatch[1]) * 1000; const num = cleaned.match(/\d+(\.\d+)?/); return num ? Number(num[0]) : null; } catch (error) { console.log("Error parsing budget:", error); return null; } } const analyseQuery = async (query) => { try { const prompt = You are an expert product recommendation assistant.Extract the following details from the user's query: Extract shopping intent from the user query. Return: - productType (string) - budget (string, optional) - purpose (string, optional) - requirements (string[], optional) ; const response = await llmJson.invoke(${prompt}\nUser Query: ${query}); const productType = await normalizeText(response.productType); const budgetNum = await parseNumericBudget(response.budget); return { productType, purpose: response.purpose || null, budget: response.budget || null, budgetNum, requirements: response.requirements || [] }; } catch (error) { console.log("Error analysing query:", error); // throw new Error("Error analysing query: " + error.message); } }; // const buildYoutubeQuery = async ({ productType, purpose, budgetNum, requirements }) => { // const parts = []; // if (budgetNum) { // const currency = budgetNum > 5000 ? "INR" : "USD"; // parts.push(best ${productType} under ${budgetNum} ${currency}); // } else { // parts.push(best ${productType}); // } // if (purpose) parts.push(${purpose}); // if (requirements?.length) parts.push(requirements.join(" ")); // parts.push("review comparison 2025"); // parts.push("review OR unboxing OR comparison"); // return parts.join(" "); // }; // const fetchSearch = async (order, query, maxResults = 10) => { // const url = "https://www.googleapis.com/youtube/v3/search"; // try { // const { data } = await axios.get(url, { // params: { // part: "snippet", // q: query, // type: "video", // maxResults, // order, // key: process.env.YOUTUBE_API_KEY // } // }); // return data.items || []; // } catch (error) { // console.log(Error searching (${order}):, error.message); // return []; // } // }; // const searchContent = async (query, maxResults = 10) => { // const url = "https://www.googleapis.com/youtube/v3/search"; // const [relevant, latest] = await Promise.all([ // fetchSearch("relevance", query, maxResults = 10), // fetchSearch("date", query, maxResults = 10) // ]); // const allVideos = [...relevant, ...latest]; // const uniqueMap = new Map(); // allVideos.forEach(item => { // if (item.id?.videoId) { // uniqueMap.set(item.id.videoId, item); // } // }); // const uniqueVideos = Array.from(uniqueMap.values()); // const videoIds = uniqueVideos.map(v => v.id.videoId).join(","); // if (!videoIds) return []; // try { // const statsUrl = "https://www.googleapis.com/youtube/v3/videos"; // const { data } = await axios.get(statsUrl, { // params: { // part: "snippet,statistics", // id: videoIds, // key: process.env.YOUTUBE_API_KEY // } // }); // return data.items.map(item => ({ // videoId: item.id, // title: item.snippet.title, // channel: item.snippet.channelTitle, // publishedAt: item.snippet.publishedAt, // views: item.statistics.viewCount, // likes: item.statistics.likeCount, // url: https://www.youtube.com/watch?v=${item.id} // })); // } catch (error) { // console.log("Error fetching video stats:", error.message); // return []; // } // }; // const extractTranscript = async (videoId) => { // try { // const enData = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' }); // return enData.map(t => t.text).join(' '); // } catch (enError) { // console.log("Error fetching transcript in English:", enError.message); // if (enError.message.includes("hi")) { // try { // const hiData = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'hi' }); // return hiData.map(t => t.text).join(' '); // } catch (hiError) { // console.log("Error fetching transcript in Hindi:", hiError.message); // } // } // const match = enError.message.match(/Available languages: (.+)/); // if (match) { // const languages = match[1].split(', ').map(lang => lang.trim()); // for (const lang of languages) { // try { // const data = await YoutubeTranscript.fetchTranscript(videoId, { lang }); // return data.map(t => t.text).join(' '); // } catch (generalError) { // console.log(Failed to fetch transcript in ${lang}:, generalError.message); // } // } // } // return null; // } // }; const main = async () => { try { const userQuery = "Looking for a budget mobile for gaming and casuality, with good battery life and storage under 20k."; const parsed = await analyseQuery(userQuery); console.log("Filtered Query:", parsed); const searchQuery = await buildYoutubeQuery(parsed); console.log("🔎 YouTube search query:", searchQuery); const results = await searchContent(searchQuery, 10, "relevance"); console.log("🎥 Results:", results); const analysis = []; for (const video of results) { const transcript = await extractTranscript(video.videoId); analysis.push({ ...video, transcript }); } console.log("Analysis:", analysis); } catch (error) { console.error("Error in main:", error); // throw new Error("Error in main: " + error.message); } } main();