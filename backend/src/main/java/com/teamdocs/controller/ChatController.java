package com.teamdocs.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.security.core.Authentication;
import reactor.core.publisher.Flux;

import com.teamdocs.service.RagChatService;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

  private final RagChatService ragChatService;

  public ChatController(RagChatService ragChatService) {
    this.ragChatService = ragChatService;
  }

  public record AskRequest(String question) {
  }

  @PostMapping("/ask")
  public ResponseEntity<?> ask(@RequestBody AskRequest body, Authentication auth) {
    if (body == null || body.question() == null || body.question().isBlank()) {
      return ResponseEntity.badRequest().body(Map.of("error", "question is required"));
    }
    return ResponseEntity.ok(ragChatService.ask(body.question().trim(), auth != null ? auth.getName() : "anonymous"));
  }

  @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  public Flux<ServerSentEvent<String>> stream(@RequestBody AskRequest body, Authentication auth) {
    if (body == null || body.question() == null || body.question().isBlank()) {
      return Flux.just(ServerSentEvent.<String>builder()
          .event("error")
          .data("question is required")
          .build());
    }
    return ragChatService.askStream(body.question().trim(), auth != null ? auth.getName() : "anonymous");
  }
}
