const ejs = require('ejs');
const path = require('path');
const puppeteer = require('puppeteer');

const viewsDir = path.join(__dirname, '..', 'views');

async function generatePDF(templateName, data) {
  const templatePath = path.join(viewsDir, templateName + '.ejs');
  const html = await ejs.renderFile(templatePath, data);

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  try {
    const page = await browser.newPage();
    await page.setDefaultNavigationTimeout(15000);
    await page.setContent(html, { waitUntil: 'networkidle2', timeout: 15000 });
    const pdf = await page.pdf({
      format: 'A4',
      margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' },
      printBackground: true,
      preferCSSPageSize: true
    });
    return pdf;
  } finally {
    await browser.close();
  }
}

module.exports = { generatePDF };
