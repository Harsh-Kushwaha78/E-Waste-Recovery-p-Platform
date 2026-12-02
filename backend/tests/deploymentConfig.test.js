const test = require("node:test");
const assert = require("node:assert/strict");

const { resolveServiceUrl } = require("../src/utils/serviceUrls");
const { buildCorsOriginHandler } = require("../src/app");

test("resolveServiceUrl returns local default in non-production when env var is unset", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevUrl = process.env.ML_SERVICE_URL;

  try {
    process.env.NODE_ENV = "development";
    delete process.env.ML_SERVICE_URL;
    assert.equal(
      resolveServiceUrl("ML_SERVICE_URL", "http://localhost:8001"),
      "http://localhost:8001"
    );
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevUrl === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = prevUrl;
  }
});

test("resolveServiceUrl returns null in production when env var is unset", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevUrl = process.env.CV_SERVICE_URL;

  try {
    process.env.NODE_ENV = "production";
    delete process.env.CV_SERVICE_URL;
    assert.equal(resolveServiceUrl("CV_SERVICE_URL", "http://localhost:8002"), null);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevUrl === undefined) delete process.env.CV_SERVICE_URL;
    else process.env.CV_SERVICE_URL = prevUrl;
  }
});

test("resolveServiceUrl trims whitespace and trailing slashes", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevUrl = process.env.ML_SERVICE_URL;

  try {
    process.env.NODE_ENV = "production";
    process.env.ML_SERVICE_URL = "  https://ewaste-ml.onrender.com///  ";
    assert.equal(
      resolveServiceUrl("ML_SERVICE_URL", "http://localhost:8001"),
      "https://ewaste-ml.onrender.com"
    );
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevUrl === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = prevUrl;
  }
});

test("buildCorsOriginHandler allows exact origins, wildcard patterns, and blocks unknown origins", () => {
  const handler = buildCorsOriginHandler(
    "https://ewaste.vercel.app/, https://ewaste-*.vercel.app"
  );
  assert.equal(typeof handler, "function");

  handler("https://ewaste.vercel.app", (err, allowed) => {
    assert.equal(err, null);
    assert.equal(allowed, true);
  });

  handler("https://ewaste-git-feature-pickup-address.vercel.app", (err, allowed) => {
    assert.equal(err, null);
    assert.equal(allowed, true);
  });

  handler("https://evil.example.com", (err, allowed) => {
    assert.ok(err instanceof Error);
    assert.equal(err.status, 403);
    assert.equal(allowed, undefined);
  });

  handler(undefined, (err, allowed) => {
    assert.equal(err, null);
    assert.equal(allowed, true);
  });
});
