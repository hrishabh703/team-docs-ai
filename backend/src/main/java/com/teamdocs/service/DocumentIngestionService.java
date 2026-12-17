package com.teamdocs.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.ai.document.Document;
import org.springframework.ai.reader.pdf.PagePdfDocumentReader;
import org.springframework.ai.reader.pdf.config.PdfDocumentReaderConfig;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Extracts text from uploaded PDF / Markdown files, splits it into chunks
 * with filename & page_number metadata, and stores embeddings in pgvector.
 */
@Service
public class DocumentIngestionService {

  private final VectorStore vectorStore;
  private final JdbcTemplate jdbc;
  private final TokenTextSplitter splitter = TokenTextSplitter.builder()
      .withChunkSize(450)
      .withMinChunkSizeChars(120)
      .build();

  public DocumentIngestionService(VectorStore vectorStore, JdbcTemplate jdbc) {
    this.vectorStore = vectorStore;
    this.jdbc = jdbc;
  }

  public Map<String, Object> ingest(MultipartFile file) throws IOException {
    if (file == null || file.isEmpty()) {
      throw new IllegalArgumentException("Please select a non-empty PDF or Markdown file.");
    }

    String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
    String lower = filename.toLowerCase();
    String fileType;
    List<Document> rawPages;

    if (lower.endsWith(".pdf")) {
      fileType = "PDF";
      ByteArrayResource resource = new ByteArrayResource(file.getBytes()) {
        @Override
        public String getFilename() {
          return filename;
        }
      };
      PagePdfDocumentReader reader = new PagePdfDocumentReader(
          resource,
          PdfDocumentReaderConfig.builder().withPagesPerDocument(1).build());
      rawPages = reader.read();
    } else if (lower.endsWith(".md") || lower.endsWith(".markdown") || lower.endsWith(".txt")) {
      fileType = "MARKDOWN";
      String content = new String(file.getBytes(), StandardCharsets.UTF_8);
      if (content.isBlank()) {
        throw new IllegalArgumentException("Uploaded Markdown/text file has no readable text.");
      }
      rawPages = List.of(new Document(content, Map.of("page_number", 1)));
    } else {
      throw new IllegalArgumentException("Unsupported file type. Upload .pdf, .md, or .txt files.");
    }

    if (rawPages.isEmpty()) {
      throw new IllegalArgumentException("No text could be extracted from " + filename);
    }

    long docId = insertDocumentRecord(filename, fileType, rawPages.size());

    // Tag every page with document_id and filename before splitting into chunks
    for (Document page : rawPages) {
      page.getMetadata().put("document_id", String.valueOf(docId));
      page.getMetadata().put("filename", filename);
      page.getMetadata().putIfAbsent("page_number", 1);
    }

    List<Document> chunks = splitter.split(rawPages);
    vectorStore.add(chunks);

    jdbc.update("UPDATE documents SET chunk_count = ? WHERE id = ?", chunks.size(), docId);

    return Map.of(
        "id", docId,
        "filename", filename,
        "fileType", fileType,
        "totalPages", rawPages.size(),
        "chunkCount", chunks.size());
  }

  public List<Map<String, Object>> listDocuments() {
    return jdbc.queryForList(
        "SELECT id, filename, file_type, total_pages, chunk_count, uploaded_at FROM documents ORDER BY uploaded_at DESC");
  }

  public Optional<Map<String, Object>> getDocumentWithChunks(long id) {
    List<Map<String, Object>> docs = jdbc.queryForList(
        "SELECT id, filename, file_type, total_pages, chunk_count, uploaded_at FROM documents WHERE id = ?",
        id);
    if (docs.isEmpty()) {
      return Optional.empty();
    }

    List<Map<String, Object>> chunks = jdbc.queryForList(
        """
            SELECT id::text AS id,
                   content,
                   COALESCE((metadata->>'page_number')::int, 1) AS page_number
            FROM vector_store
            WHERE metadata->>'document_id' = ?
            ORDER BY page_number ASC
            """,
        String.valueOf(id));

    return Optional.of(Map.of("document", docs.get(0), "chunks", chunks));
  }

  public boolean deleteDocument(long id) {
    jdbc.update("DELETE FROM vector_store WHERE metadata->>'document_id' = ?", String.valueOf(id));
    return jdbc.update("DELETE FROM documents WHERE id = ?", id) > 0;
  }

  private long insertDocumentRecord(String filename, String fileType, int totalPages) {
    KeyHolder keyHolder = new GeneratedKeyHolder();
    jdbc.update(con -> {
      PreparedStatement ps = con.prepareStatement(
          "INSERT INTO documents (filename, file_type, total_pages) VALUES (?, ?, ?)",
          Statement.RETURN_GENERATED_KEYS);
      ps.setString(1, filename);
      ps.setString(2, fileType);
      ps.setInt(3, totalPages);
      return ps;
    }, keyHolder);
    Map<String, Object> keys = keyHolder.getKeys();
    return keys != null && keys.get("id") instanceof Number n ? n.longValue() : -1L;
  }
}
