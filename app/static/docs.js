const root = document.querySelector("#api-operations");

function operation(method, path, schema) {
  const entry = document.createElement("details");
  const summary = document.createElement("summary");
  const title = document.createElement("strong");
  title.className = method === "get" ? "http-read" : "http-write";
  title.textContent = method.toUpperCase();
  const route = document.createElement("code");
  route.textContent = path;
  summary.append(title, route, document.createTextNode(schema.summary || ""));
  const details = document.createElement("pre");
  details.textContent = JSON.stringify({
    parameters: schema.parameters ?? [],
    ...(schema.requestBody ? { requestBody: schema.requestBody } : {}),
    responses: schema.responses,
  }, null, 2);
  entry.append(summary, details);
  return entry;
}

async function render() {
  const response = await fetch("/openapi.json");
  if (!response.ok) throw new Error("Could not read the OpenAPI schema.");
  const schema = await response.json();
  const operations = Object.entries(schema.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, details]) => operation(method, path, details))
  );
  const heading = document.createElement("h2");
  heading.textContent = "Schemas";
  const models = document.createElement("pre");
  models.textContent = JSON.stringify(schema.components?.schemas ?? {}, null, 2);
  root.replaceChildren(...operations, heading, models);
}

render().catch((error) => { root.textContent = error.message; });
