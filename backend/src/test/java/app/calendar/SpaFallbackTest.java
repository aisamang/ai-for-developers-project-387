package app.calendar;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class SpaFallbackTest {

  @Autowired MockMvc mockMvc;

  @Test
  void rootServesIndex() throws Exception {
    mockMvc
        .perform(get("/"))
        .andExpect(status().isOk())
        .andExpect(forwardedUrl("index.html")); // welcome page forwards; MockMvc does not follow
  }

  @Test
  void spaPathsFallBackToIndex() throws Exception {
    for (String path : new String[] {"/book", "/book/short", "/admin", "/admin/event-types"}) {
      mockMvc
          .perform(get(path))
          .andExpect(status().isOk())
          .andExpect(content().string(org.hamcrest.Matchers.containsString("test index")));
    }
  }

  @Test
  void apiStillServedByControllers() throws Exception {
    mockMvc
        .perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ok"));
  }

  @Test
  void unknownApiPathIsNotIndex() throws Exception {
    mockMvc.perform(get("/api/nope")).andExpect(status().isNotFound());
    mockMvc.perform(get("/api/event-types/nope")).andExpect(status().isNotFound());
  }

  @Test
  void missingAssetIsNotFound() throws Exception {
    mockMvc.perform(get("/assets/missing.js")).andExpect(status().isNotFound());
  }
}
