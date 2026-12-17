package com.teamdocs.controller;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Simple starter endpoints so you can see embeddings and local AI working live.
 */
@RestController
@RequestMapping("/api/test")
public class TestAiController {

  private final EmbeddingModel embeddingModel;
  private final ChatClient chatClient;

  public TestAiController(EmbeddingModel embeddingModel, ChatClient.Builder chatBuilder) {
    this.embeddingModel = embeddingModel;
    this.chatClient = chatBuilder.build();
  }

  /** Turns any text into its "meaning code" (768 numbers). */
  @GetMapping("/embed")
  public Map<String, Object> embed(@RequestParam(defaultValue = "How do we deploy?") String text) {
    float[] vector = embeddingModel.embed(text);
    List<Float> preview = new ArrayList<>();
    for (int i = 0; i < Math.min(10, vector.length); i++) {
      preview.add(vector[i]);
    }
    return Map.of(
        "inputText", text,
        "dimensions", vector.length,
        "first10Numbers", preview);
  }

  /** Asks local Ollama (llama3.2) a quick question. */
  @GetMapping("/ask")
  public Map<String, Object> ask(@RequestParam(defaultValue = "Say hello in one short sentence!") String q) {
    String answer = chatClient.prompt().user(q).call().content();
    return Map.of("question", q, "answer", answer);
  }
}
