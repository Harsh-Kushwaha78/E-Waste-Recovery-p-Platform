// backend/src/utils/serviceUrls.js
//
// Resolves optional microservice URLs cleanly across local dev and production.
// In non-production environments, unset URLs fall back to local ports.
// In production (NODE_ENV === "production"), unset URLs remain null so
// optional services report honestly as unconfigured rather than probing localhost.

function resolveServiceUrl(envVarName, localDefaultUrl) {
  const configured = process.env[envVarName];
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return localDefaultUrl;
}

function getMlServiceUrl() {
  return resolveServiceUrl("ML_SERVICE_URL", "http://localhost:8001");
}

function getCvServiceUrl() {
  return resolveServiceUrl("CV_SERVICE_URL", "http://localhost:8002");
}

module.exports = { resolveServiceUrl, getMlServiceUrl, getCvServiceUrl };
