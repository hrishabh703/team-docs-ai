package com.teamdocs.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

import org.springframework.http.codec.ServerSentEvent;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import reactor.core.publisher.Flux;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Retrieval-Augmented Generation (RAG): searches pgvector for the closest
 * matching
 * chunks and asks the LLM to answer strictly from those chunks with citations.
 */
@Service
public class RagChatService {

  private final JdbcTemplate jdbc;

  private static final String SYSTEM_PROMPT = """
      You are an internal engineering knowledge assistant.
      Answer the user's question using ONLY the provided document excerpts below.
      Always cite your sources inline using the format [filename, p. X].
      If the excerpts do not contain enough information to answer, reply clearly:
      "I could not find this in the uploaded team documents."
      Keep answers clear and concise.
      """;

  private final VectorStore vectorStore;
  private final ChatClient chatClient;
  private final ObjectMapper objectMapper;

  public RagChatService(
      VectorStore vectorStore,
      ChatClient.Builder chatBuilder,
      ObjectMapper objectMapper,
      JdbcTemplate jdbc) {
    this.vectorStore = vectorStore;
    this.chatClient = chatBuilder.build();
    this.objectMapper = objectMapper;
    this.jdbc = jdbc;
  }

  private void logChat(String userEmail, String question, int citationCount, long latencyMs) {
    jdbc.update(
        "INSERT INTO chat_logs (user_email, question, citation_count, latency_ms) VALUES (?, ?, ?, ?)",
        userEmail, question, citationCount, latencyMs);
  }

  public record Citation(String filename, int pageNumber, String snippet) {
  }

  public record RagAnswer(String question, String answer, List<Citation> citations) {
  }

  public RagAnswer ask(String question, String userEmail) {
    long startMs = System.currentTimeMillis();
    RetrievedContext ctx = retrieveContext(question);
    if (ctx.promptText() == null) {
      return new RagAnswer(
          question,
          "I could not find this in the uploaded team documents.",
          List.of());
    }

    String answer = chatClient.prompt()
        .system(SYSTEM_PROMPT)
        .user(ctx.promptText())
        .call()
        .content();
    logChat(userEmail, question, ctx.citations().size(), System.currentTimeMillis() - startMs);
    return new RagAnswer(question, answer, ctx.citations());
  }

  public Flux<ServerSentEvent<String>> askStream(String question, String userEmail) {
    long startMs = System.currentTimeMillis();
    RetrievedContext ctx = retrieveContext(question);

    ServerSentEvent<String> citationsEvent = ServerSentEvent.<String>builder()
        .event("citations")
        .data(toJson(ctx.citations()))
        .build();

    ServerSentEvent<String> doneEvent = ServerSentEvent.<String>builder()
        .event("done")
        .data("[DONE]")
        .build();

    if (ctx.promptText() == null) {
      ServerSentEvent<String> fallback = ServerSentEvent.<String>builder()
          .event("token")
          .data("I could not find this in the uploaded team documents.")
          .build();
      return Flux.just(citationsEvent, fallback, doneEvent);
    }

    Flux<ServerSentEvent<String>> tokens = chatClient.prompt()
        .system(SYSTEM_PROMPT)
        .user(ctx.promptText())
        .stream()
        .content()
        .map(tok -> ServerSentEvent.<String>builder().event("token").data(tok).build())
        .doOnComplete(() -> logChat(userEmail, question, ctx.citations().size(), System.currentTimeMillis() - startMs));

    return Flux.concat(Flux.just(citationsEvent), tokens, Flux.just(doneEvent));
  }

  private String toJson(Object value) {
    try {
      return objectMapper.writeValueAsString(value);
    } catch (JsonProcessingException e) {
      return "[]";
    }
  }

  private record RetrievedContext(String promptText, List<Citation> citations) {
  }

  private RetrievedContext retrieveContext(String question) {
    List<Document> matches = vectorStore.similaritySearch(
        SearchRequest.builder()
            .query(question)
            .topK(5)
            .similarityThreshold(0.45)
            .build());

    if (matches.isEmpty()) {
      return new RetrievedContext(null, List.of());
    }

    StringBuilder context = new StringBuilder();
    Map<String, Citation> uniqueCitations = new LinkedHashMap<>();

    for (Document doc : matches) {
      String filename = String.valueOf(doc.getMetadata().getOrDefault("filename", "unknown"));
      int page = parsePage(doc.getMetadata().get("page_number"));
      String text = doc.getText() != null ? doc.getText().trim() : "";

      context.append("[Source: ").append(filename).append(", p. ").append(page).append("]\n")
          .append(text).append("\n\n");

      String citeKey = filename + ":" + page;
      String snippet = text.length() > 180 ? text.substring(0, 180) + "..." : text;
      uniqueCitations.putIfAbsent(citeKey, new Citation(filename, page, snippet));
    }

    String userPrompt = "Document excerpts:\n\n" + context + "\nQuestion: " + question;
    return new RetrievedContext(userPrompt, new ArrayList<>(uniqueCitations.values()));
  }

  private static int parsePage(Object val) {
    if (val instanceof Number n)
      return n.intValue();
    if (val != null) {
      try {
        return Integer.parseInt(val.toString());
      } catch (NumberFormatException ignored) {
      }
    }
    return 1;
  }
}
