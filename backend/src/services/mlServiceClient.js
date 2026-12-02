// backend/src/services/mlServiceClient.js
//
// Thin HTTP client to the Python ml-service. Every call is wrapped so a
// down/unconfigured ml-service produces a clear, typed error instead of
// an uncaught exception.

const { getMlServiceUrl } = require("../utils/serviceUrls");

class MlServiceUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = "MlServiceUnavailableError";
  }
}

async function getPricePrediction(features) {
  const mlServiceUrl = getMlServiceUrl();
  if (!mlServiceUrl) {
    throw new MlServiceUnavailableError(
      "ML price-prediction service is not configured in this deployment."
    );
  }

  let response;
  try {
    response = await fetch(`${mlServiceUrl}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(features),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    throw new MlServiceUnavailableError(
      `ML service is unreachable. (${err.message})`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new MlServiceUnavailableError("ML service returned an unexpected response.");
  }

  if (!response.ok) {
    const err = new Error(data.message || "ML service returned an error.");
    err.status = response.status;
    err.mlServiceError = data;
    throw err;
  }

  return data;
}

module.exports = { getPricePrediction, MlServiceUnavailableError };
