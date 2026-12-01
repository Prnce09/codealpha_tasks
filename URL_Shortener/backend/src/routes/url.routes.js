
import express from "express";
import {
    createShortUrl,
    redirectToOriginalUrl,
    getUrlStats
} from "../controllers/url.controller.js";

const router = express.Router();

// Create Short URL
router.post("/shorten", createShortUrl);

// Redirect to Original URL
router.get("/:shortCode", redirectToOriginalUrl);

//URL Statistics
router.get("/:shortCode/stats", getUrlStats);

export default router;
