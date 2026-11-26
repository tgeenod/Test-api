const express = require("express");
const cheerio = require("cheerio");
const fs = require("fs");
const os = require("os");

let puppeteer;
try {
  puppeteer = require("puppeteer-core");
} catch (e) {}

let chromium;
try {
  chromium = require("@sparticuz/chromium");
} catch (e) {}

const app = express();
const router = express.Router();

const handleRoute = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    res.status(500).send({ status: false, message: err.message });
  }
};

async function getBrowserConfig() {
  const isVercel = Boolean(process.env.VERCEL);

  if (isVercel && chromium) {
    return {
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
      args: chromium.args,
    };
  }

  let localPath = null;
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    localPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  } else {
    const platform = os.platform();
    if (platform === "darwin") {
      const p = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
      if (fs.existsSync(p)) localPath = p;
    } else if (platform === "win32") {
      const paths = [
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA + "\\Google\\Chrome\\Application\\chrome.exe",
      ];
      for (const p of paths) {
        if (p && fs.existsSync(p)) {
          localPath = p;
          break;
        }
      }
    } else if (platform === "linux") {
      const paths = [
        "/usr/bin/google-chrome",
        "/usr/bin/chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
      ];
      for (const p of paths) {
        if (fs.existsSync(p)) {
          localPath = p;
          break;
        }
      }
    }
  }

  return {
    executablePath: localPath,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-zygote",
      "--single-process",
      "--disable-blink-features=AutomationControlled",
    ],
  };
}

async function fb(url) {
  if (!puppeteer) {
    return {
      status: false,
      message: "puppeteer-core is not installed.",
    };
  }

  const config = await getBrowserConfig();
  if (!config.executablePath) {
    return {
      status: false,
      message: "Chromium executable not found.",
    };
  }

  const browser = await puppeteer.launch({
    executablePath: config.executablePath,
    headless: config.headless,
    ignoreDefaultArgs: ["--enable-automation"],
    args: config.args,
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    );

    await page.goto("https://fdown.net/", { waitUntil: "networkidle2" });
    await page.waitForSelector('input[name="URLz"]', { timeout: 15000 });
    await page.type('input[name="URLz"]', url);
    await page.click('button[type="submit"]');
    await page.waitForSelector("#sdlink, .alert-danger", { timeout: 30000 });

    const results = await page.evaluate(() => {
      const errorEl = document.querySelector(".alert-danger");
      if (errorEl) {
        return { error: errorEl.innerText.trim() };
      }

      const titleEl = document.querySelector(".lib-text");
      const title = titleEl ? titleEl.innerText.trim() : "Facebook Video";

      const sdLinkEl = document.getElementById("sdlink");
      const hdLinkEl = document.getElementById("hdlink");

      const downloads = [];
      if (sdLinkEl) {
        downloads.push({
          quality: "Normal (SD)",
          url: sdLinkEl.getAttribute("href"),
        });
      }
      if (hdLinkEl) {
        downloads.push({ quality: "HD", url: hdLinkEl.getAttribute("href") });
      }

      return { title, downloads };
    });

    if (results.error) {
      throw new Error(results.error);
    }

    if (!results.downloads || results.downloads.length === 0) {
      throw new Error("Could not extract any download links from the page.");
    }

    return {
      status: true,
      result: results,
    };
  } catch (error) {
    return {
      status: false,
      message: error.message,
    };
  } finally {
    await browser.close();
  }
}

async function fbb(url) {
  if (!url) {
    throw new Error("URL is required");
  }

  const params = new URLSearchParams();
  params.append("URLz", url);

  try {
    const response = await fetch("https://fdown.net/download.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (Linux; Android 14)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
        Origin: "https://fdown.net",
        Referer: "https://fdown.net/index.php?error=no_url",
        Cookie: "_ga=GA1.1.953966476.1772805374; cf_clearance=tDa69_Ibbf5rk3HF0bc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2y-1772805377-1.2.1.1-4PEOGhu8weyI0ViTWrrbc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2yl6JPoE_m._iEp6X95HSq0Pbc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2yaGG25nUqwad4POrGLd5TxXNPxCbKkpVgKs3I0uNwP_GJcDbc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2y.0TY4Fqmr_Jbc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2y; __gads=ID=0c703c077a52bdb4:T=1772805378:RT=1772805378:S=ALNI_Mbp_yo2StL3p9NcRKBINC7cpTLRIA; __gpi=UID=00001215a1295274:T=1772805378:RT=1772805378:S=ALNI_MY_Hizguetp-vDq4FGpBPdI9_WrSQ; __eoi=ID=a68cc9d0c8d00d6b:T=1772805378:RT=1772805378:S=AA-Afjb60t7nn9hpt1a4caDlTVHo; FCCDCF=%5Bnull%2Cnull%2Cnull%2Cnull%2Cnull%2Cnull%2C%5B%5B32%2C%22%5B%5C%223672bf2c-646c-4f74-a384-1c7b29f99957%5C%22%2C%5B1772805377%2C558000000%5D%5D%22%5D%5D%5D; FCNEC=%5B%5B%22AKsRol9igwIsGiKYbc1q5mlw63yd2u2cn0hs6jnzf2gljhr486u3dkgm2y-0LCAamQz015fAy00RHuFN7PGCg5LfR5ODJhjb8wPlYrYoqKOultOvbGiu4mya_TzENGd1WIWIzC5hQp7Ipky-N8g6DMyy-zrGmJjF-a8D-nCPJyg%3D%3D%22%5D%5D; _ga_82ERN9JZD3=GS2.1.s1772805373$o1$g1$t1772805436$j60$l0$h0",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      throw new Error("HTTP Error! Status: " + response.status);
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const title = $("div.lib-row.lib-header").text().trim();
    const desc = $("div.lib-row.lib-desc:nth-child(2)").text().replace("Description:", "").trim();
    const duration = $("div.lib-row.lib-desc:nth-child(3)").text().replace("Duration:", "").trim();
    const image = $("div.col-xs-6.col-xs-offset-3.no-padding.lib-item > div > div > div:nth-child(1) > img").attr("src");
    const sd = $("#sdlink").attr("href") || null;
    const hd = $("#hdlink").attr("href") || null;

    if (!sd && !hd) {
      throw new Error("Invalid Facebook URL");
    }

    return {
      success: true,
      code: response.status,
      result: {
        title,
        desc,
        duration,
        image,
        sd,
        hd,
      },
    };
  } catch (error) {
    console.error("Error fetching the Facebook video:", error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

router.get("/fb", handleRoute(async (req, res) => {
  const url = req.query.url || req.query.link;
  if (!url) return res.status(400).send({ status: false, result: "Please provide a valid Facebook URL !" });

  const data = await fb(url);
  if (!data) return res.status(500).send({ status: false });
  res.send({ status: true, result: data });
}));

router.get("/fbb", handleRoute(async (req, res) => {
  const url = req.query.url || req.query.link;
  if (!url) return res.status(400).send({ status: false, result: "Please provide a valid Facebook URL !" });

  const data = await fbb(url);
  if (!data) return res.status(500).send({ status: false });
  res.send({ status: true, result: data });
}));

app.use("/", router);

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
