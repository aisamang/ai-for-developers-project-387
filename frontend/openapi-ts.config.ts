import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "../typespec/tsp-output/openapi.yaml",
  output: "src/api",
});
