/** Take screenshots of the game using Playwright */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

// Simple static file server
function createServer(dir, port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let filePath = path.join(dir, req.url === '/' ? 'index.html' : req.url);
      // Security: prevent directory traversal
      filePath = path.normalize(filePath);
      if (!filePath.startsWith(dir)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }

      fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404); res.end('Not found'); return; }
        const ext = path.extname(filePath).toLowerCase();
        const types = {
          '.html': 'text/html', '.js': 'application/javascript',
          '.css': 'text/css', '.json': 'application/json',
          '.jpg': 'image/jpeg', '.png': 'image/png',
        };
        res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(port, () => resolve(server));
    server.on('error', reject);
  });
}

async function takeScreenshots() {
  const gameDir = path.join(__dirname, 'game');
  const shotsDir = path.join(__dirname, 'screenshots');

  if (!fs.existsSync(shotsDir)) fs.mkdirSync(shotsDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const server = await createServer(gameDir, 8080);

  try {
    // Shot 1: Start screen (dawn at campfire)
    await page.goto('http://localhost:8080?shot=start&seed=12345', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(shotsDir, '1-start.jpg'), type: 'jpeg', quality: 85 });
    console.log('Captured 1-start.jpg');

    // Shot 2: Play screen (mid-day exploration)
    await page.goto('http://localhost:8080?shot=play&seed=12345', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(shotsDir, '2-play.jpg'), type: 'jpeg', quality: 85 });
    console.log('Captured 2-play.jpg');

    // Shot 3: End screen (night defense)
    await page.goto('http://localhost:8080?shot=end&seed=12345', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(shotsDir, '3-end.jpg'), type: 'jpeg', quality: 85 });
    console.log('Captured 3-end.jpg');

  } finally {
    server.close();
    await browser.close();
  }
}

takeScreenshots().catch(console.error);