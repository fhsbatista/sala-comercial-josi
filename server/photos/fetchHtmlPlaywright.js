/** @typedef {import('playwright').Browser} Browser */

/** @type {Promise<Browser> | null} */
let browserPromise = null

async function getBrowser() {
  if (!browserPromise) {
    const { chromium } = await import('playwright')
    browserPromise = chromium.launch({ headless: true })
  }
  return browserPromise
}

/**
 * Busca HTML do anúncio com navegador real (contorna Cloudflare da Compacto/Redentora).
 * @param {string} url
 */
export async function fetchListingHtmlPlaywright(url) {
  const browser = await getBrowser()
  const page = await browser.newPage({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'pt-BR',
  })

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90_000 })
    await waitForRealPage(page)
    return await page.content()
  } finally {
    await page.close()
  }
}

/** @param {import('playwright').Page} page */
async function waitForRealPage(page) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const html = await page.content()
    const hasSku = /"sku"\s*:\s*"\d{3,}"/.test(html)
    const hasOci = /objectstorage[^"'\\\s]+?\.(?:jpe?g|webp|png)/i.test(html)
    if (!/just a moment|um momento/i.test(html) && (hasSku || hasOci)) {
      return
    }
    await page.waitForTimeout(1500)
  }
  const finalHtml = await page.content()
  if (/just a moment|um momento/i.test(finalHtml)) {
    throw new Error('Cloudflare challenge')
  }
}

export async function closePlaywrightBrowser() {
  if (browserPromise) {
    const browser = await browserPromise
    await browser.close()
    browserPromise = null
  }
}