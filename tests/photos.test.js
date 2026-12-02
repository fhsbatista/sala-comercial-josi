import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractPhotoUrlsFromHtml } from '../server/photos/extract.js'

describe('extractPhotoUrlsFromHtml', () => {
  it('extracts Redentora OCI gallery URLs from HTML', () => {
    const html = `
      <img src="https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/a/b/foto_/2021/12733/teste-0.jpg">
      <img data-src="https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/a/b/foto_/2021/12733/teste-1.jpg">
      <img src="/images/logo.png">
    `

    const urls = extractPhotoUrlsFromHtml(html)
    assert.equal(urls.length, 2)
    assert.match(urls[0], /teste-0\.jpg$/)
    assert.match(urls[1], /teste-1\.jpg$/)
  })

  it('ignores Cloudflare challenge pages', () => {
    const urls = extractPhotoUrlsFromHtml('<html>Just a moment...</html>')
    assert.deepEqual(urls, [])
  })

  it('filters gallery URLs by listing code', async () => {
    const { extractAndExpandPhotos } = await import('../server/photos/extract.js')
    const html = `
      <img src="https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/a/b/ksi/o/989/foto_/2026/29244/foto-a-0.webp">
      <img src="https://axvliw1bcpyx.objectstorage.sa-vinhedo-1.oci.customer-oci.com/n/a/b/ksi/o/989/foto_/2026/99999/outro-0.webp">
    `
    const listingUrl =
      'https://www.compactoimoveis.com.br/alugar/Sao-Jose-do-Rio-Preto/Comercial/Sala/Boa-Vista/29244'
    const urls = await extractAndExpandPhotos(html, listingUrl)
    assert.equal(urls.length, 1)
    assert.match(urls[0], /\/29244\//)
  })
})