import fs from "node:fs";

const BASE_URL = "http://localhost:8081";
const evalSet = JSON.parse(fs.readFileSync(new URL("./eval-set.json", import.meta.url), "utf8"));

// 1. Log in to get a JWT token
const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "member@teamdocs.local", password: "member123" }),
});
const { token } = await loginRes.json();
if (!token) throw new Error("Login failed — is Spring Boot running on 8081?");

let retrievalPasses = 0;
let answerPasses = 0;

for (const item of evalSet) {
    // TODO 1: Call POST `${BASE_URL}/api/chat/ask` with Authorization header and { question: item.question }
    // const res = await fetch(...);
    // const data = await res.json(); // { question, answer, citations: [{ filename, pageNumber, snippet }] }
    const res = await fetch(`${BASE_URL}/api/chat/ask`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ question: item.question })
    });
    const data = await res.json();


    // TODO 2: Score Retrieval (retrievalOk = boolean)
    // Hint:
    // - If item.shouldAnswer is true: check if data.citations has a match for item.expectedFile & item.expectedPage
    // - If item.shouldAnswer is false: check if data.citations.length === 0
    let retrievalOk = false;
    if (item.shouldAnswer === true) {
        retrievalOk = data.citations.some((citation) => citation.filename === item.expectedFile && citation.pageNumber === item.expectedPage);
    }
    if (item.shouldAnswer === false) {
        retrievalOk = data.citations.length === 0;
    }

    // TODO 3: Score Answer (answerOk = boolean)
    // Hint: check if every word in item.mustContain appears in data.answer.toLowerCase()
    // (e.g. item.mustContain.every((kw) => data.answer.toLowerCase().includes(kw.toLowerCase())))

    // Print PASS/FAIL for this question and update retrievalPasses / answerPasses
    const answerText = (data.answer || "").toLowerCase();
    let answerOk = true;
    for (const word of item.mustContain) {
        if (!answerText.includes(word.toLowerCase())) {
            answerOk = false;
            break;
        }
    }
    if (retrievalOk) retrievalPasses++;
    if (answerOk) answerPasses++;
    console.log(
        `Q: ${item.question}\n  Retrieval: ${retrievalOk ? "PASS" : "FAIL"} | Answer: ${answerOk ? "PASS" : "FAIL"}\n`
    );

}

console.log(`\nRetrieval Score: ${retrievalPasses}/${evalSet.length}`);
console.log(`Answer Score:    ${answerPasses}/${evalSet.length}`);