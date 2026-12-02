// backend/src/routes/health.js
//
// GET /api/health
//
// Purpose: let the frontend (and you, while testing) know:
//   1. The backend process is up.
//   2. Whether MongoDB is currently connected.
//   3. Live status of optional ML and CV microservices.
//
// This route deliberately never throws. It always returns 200 with an
// honest status object.

const express = require("express");
const { getDbState } = require("../config/db");
const { getMlServiceUrl, getCvServiceUrl } = require("../utils/serviceUrls");

const router = express.Router();

router.get("/", async (req, res) => {
  const db = getDbState();
  const mlServiceUrl = getMlServiceUrl();
  const cvServiceUrl = getCvServiceUrl();

  let mlService;
  if (!mlServiceUrl) {
    mlService = {
      reachable: false,
      configured: false,
      note: "ML service is not configured in this deployment (optional). Price predictions will return 503.",
    };
  } else {
    try {
      const response = await fetch(`${mlServiceUrl}/health`, {
        signal: AbortSignal.timeout(2500),
      });
      const data = await response.json();
      mlService = {
        reachable: response.ok,
        configured: true,
        modelLoaded: data.modelLoaded,
        modelVersion: data.modelVersion,
        isDemoData: data.isDemoData,
      };
    } catch {
      mlService = {
        reachable: false,
        configured: true,
        note: "ML service is configured but currently unreachable or waking up. Price predictions will return 503 until it is ready.",
      };
    }
  }

  let cvService;
  if (!cvServiceUrl) {
    cvService = {
      reachable: false,
      configured: false,
      note: "CV service is not configured in this deployment (optional). Manual component entry still works.",
    };
  } else {
    try {
      const response = await fetch(`${cvServiceUrl}/health`, {
        signal: AbortSignal.timeout(2500),
      });
      const data = await response.json();
      cvService = {
        reachable: response.ok,
        configured: true,
        mode: data.mode,
      };
    } catch {
      cvService = {
        reachable: false,
        configured: true,
        note: "CV service is configured but currently unreachable. Image analysis will return 503 until it is running - manual component entry still works.",
      };
    }
  }

  res.status(200).json({
    status: "ok",
    service: "ewaste-backend",
    timestamp: new Date().toISOString(),
    database: {
      connected: db.connected,
      note: db.connected
        ? "MongoDB is connected."
        : "MongoDB is NOT connected. API will still run, but any route needing the database will fail explicitly.",
      lastError: db.lastError,
    },
    mlService,
    cvService,
  });
});

module.exports = router;
