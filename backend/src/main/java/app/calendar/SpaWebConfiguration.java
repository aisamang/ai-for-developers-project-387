package app.calendar;

import java.io.IOException;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Отдаёт собранный фронтенд из {@code static/} и возвращает {@code index.html} для путей SPA
 * ({@code /book}, {@code /admin} …), у которых нет файла. {@code /api/**} и пути с расширением
 * (отсутствующие ассеты) в фолбэк не попадают и остаются 404.
 */
@Configuration
class SpaWebConfiguration implements WebMvcConfigurer {

  @Override
  public void addResourceHandlers(ResourceHandlerRegistry registry) {
    registry
        .addResourceHandler("/**")
        .addResourceLocations("classpath:/static/")
        .resourceChain(true)
        .addResolver(
            new PathResourceResolver() {
              @Override
              protected Resource getResource(String resourcePath, Resource location)
                  throws IOException {
                Resource requested = super.getResource(resourcePath, location);
                if (requested != null) {
                  return requested;
                }
                if (isApi(resourcePath) || hasExtension(resourcePath)) {
                  return null;
                }
                Resource index = new ClassPathResource("static/index.html");
                return index.exists() ? index : null;
              }
            });
  }

  private static boolean isApi(String path) {
    return path.equals("api") || path.startsWith("api/");
  }

  private static boolean hasExtension(String path) {
    return path.substring(path.lastIndexOf('/') + 1).contains(".");
  }
}
