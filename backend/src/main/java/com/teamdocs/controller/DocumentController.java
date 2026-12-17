package com.teamdocs.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.teamdocs.service.DocumentIngestionService;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

  private final DocumentIngestionService ingestionService;

  public DocumentController(DocumentIngestionService ingestionService) {
    this.ingestionService = ingestionService;
  }

  @PostMapping("/upload")
  public ResponseEntity<Map<String, Object>> upload(@RequestParam("file") MultipartFile file) {
    try {
      return ResponseEntity.status(HttpStatus.CREATED).body(ingestionService.ingest(file));
    } catch (IllegalArgumentException ex) {
      return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    } catch (Exception ex) {
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
          .body(Map.of("error", "Failed to process file: " + ex.getMessage()));
    }
  }

  @GetMapping
  public List<Map<String, Object>> list() {
    return ingestionService.listDocuments();
  }

  @GetMapping("/{id}")
  public ResponseEntity<Map<String, Object>> details(@PathVariable long id) {
    return ingestionService.getDocumentWithChunks(id)
        .map(ResponseEntity::ok)
        .orElseGet(() -> ResponseEntity.notFound().build());
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Map<String, Object>> delete(@PathVariable long id) {
    if (!ingestionService.deleteDocument(id)) {
      return ResponseEntity.notFound().build();
    }
    return ResponseEntity.ok(Map.of("deleted", id));
  }

}
