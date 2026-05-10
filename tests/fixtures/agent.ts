const model = "gpt-4o";
const provider = "openai";
const vectorStore = "pinecone";
const dataset = "data.jsonl";
const token = process.env.OPENAI_API_KEY;

console.log(model, provider, vectorStore, dataset, token);
