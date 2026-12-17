# Engineering Team Handbook

## What is RAG in Our Platform?
RAG (Retrieval-Augmented Generation) is our open-book AI pattern.
Instead of letting the AI guess from memory, our backend searches PostgreSQL `pgvector` for the top 5 matching document chunks and passes only those excerpts to the LLM so every answer includes accurate file and page citations.

## How to Deploy Services Locally
1. Start PostgreSQL with `pgvector` and Ollama using `docker compose up -d`.
2. Ensure database migrations run automatically via Flyway on Spring Boot startup.
3. Run the Spring Boot API on port `8080` using `mvn spring-boot:run`.
4. Run the Next.js frontend on port `3000` using `npm run dev`.

## On-Call Escalation Rules
- Severity 1 (production down): Page the primary on-call engineer within 5 minutes on PagerDuty and open `#inc-sev1`.
- Severity 2 (degraded search or slow embeddings): Post in `#eng-platform` and inspect the Grafana latency dashboard.
- Rotate JWT signing secrets every 90 days via AWS Secrets Manager.
