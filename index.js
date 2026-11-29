const express = require("express");
const axios = require("axios");

const app = express();
const PORT = process.env.PORT || 3000;

const YT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const YT_ULTRA = "https://api.ytultra.com";

async function _ytUltraResolve(url) {
  try {
    const response = await axios.post(`${YT_ULTRA}/ikool/youtube/download`, { url }, {
      headers: {
        "User-Agent": YT_UA,
        "Content-Type": "application/json",
        Origin: "https://www.ytultra.com",
        Referer: "https://www.ytultra.com/en/youtube-video-downloader/",
        Accept: "application/json",
      },
      timeout: 35000,
    });

    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.message || "Failed to resolve video from API.");
  }
}

app.get("/", (req, res) => {
  res.json({ status: "ok", usage: "GET /resolve?url=<youtube_url>" });
});

app.get("/resolve", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ success: false, error: "Missing 'url' query parameter" });

  try {
    const rawData = await _ytUltraResolve(url);
    return res.json({ success: true, input_url: url, data: rawData });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, "0.0.0.0", () => console.log(`Server listening on port ${PORT}`));
