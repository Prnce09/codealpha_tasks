
import { nanoid } from "nanoid";
import Url from "../models/url.model.js";

// Create Short URL
export const createShortUrl = async (req, res) => {
    try {
        const { originalUrl } = req.body;

        // Check URL
        if (!originalUrl) {
            return res.status(400).json({
                success: false,
                message: "Original URL is required"
            });
        }

        // Validate URL
        let parsedUrl;

        try {
            parsedUrl = new URL(originalUrl);
        } catch {
            return res.status(400).json({
                success: false,
                message: "Invalid URL format"
            });
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return res.status(400).json({
                success: false,
                message: "Only HTTP and HTTPS URLs are allowed"
            });
        }

        // Generate unique short code
        const shortCode = nanoid(7);

        // Generate short URL
        const shortUrl = `${process.env.BASE_URL}/${shortCode}`;

        // Save URL in database
        const newUrl = await Url.create({
            originalUrl,
            shortCode,
            shortUrl
        });

        return res.status(201).json({
            success: true,
            message: "Short URL created successfully",
            data: newUrl
        });

    } catch (error) {
        console.error("Create URL Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const redirectToOriginalUrl = async (req, res) => {
    try {
        const { shortCode } = req.params;

        // Find URL in MongoDB
        const url = await Url.findOne({ shortCode });

        if (!url) {
            return res.status(404).json({
                success: false,
                message: "Short URL not found"
            });
        }

        // Check expiration
        if (url.expiresAt && url.expiresAt < new Date()) {
            return res.status(410).json({
                success: false,
                message: "Short URL has expired"
            });
        }

        // Increase click count
        url.clicks += 1;
        await url.save();

        // Redirect to original website
        return res.redirect(302, url.originalUrl);

    } catch (error) {
        console.error("Redirect Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const getUrlStats = async (req, res) => {
    try {
        const { shortCode } = req.params;

        const url = await Url.findOne({ shortCode });

        if (!url) {
            return res.status(404).json({
                success: false,
                message: "Short URL not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "URL statistics fetched successfully",
            data: {
                originalUrl: url.originalUrl,
                shortUrl: url.shortUrl,
                shortCode: url.shortCode,
                clicks: url.clicks,
                createdAt: url.createdAt,
                expiresAt: url.expiresAt
            }
        });

    } catch (error) {
        console.error("Get URL Stats Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
