import test from 'node:test'
import assert from 'node:assert/strict'
import { articleJsonLd, faqJsonLd, breadcrumbJsonLd, jsonLdString } from './blogSeo.mjs'

const post = { title: 'Tinnitus explained', excerpt: 'Short.', metaDescription: null, publishedAt: '2026-12-25T03:30:00.000Z', updatedAt: '2026-12-26T03:30:00.000Z', authorName: 'Bhanu Shukla', keywords: ['tinnitus'], category: 'Hearing' }

test('the article carries the facts search engines need', () => {
  const ld = articleJsonLd({ post, author: { credentials: 'M.Sc. Audiology' }, url: 'https://irehabcare.com/blog/tinnitus', image: 'https://x/img.webp', siteName: 'iRehabCare', logo: 'https://irehabcare.com/logo.png' })
  assert.equal(ld['@type'], 'Article')
  assert.equal(ld.headline, 'Tinnitus explained')
  assert.equal(ld.description, 'Short.')
  assert.equal(ld.dateModified, '2026-12-26T03:30:00.000Z')
  assert.equal(ld.author.name, 'Bhanu Shukla')
  assert.equal(ld.author.url, 'https://irehabcare.com/blog/author')
  assert.equal(ld.publisher.name, 'iRehabCare')
})

test('questions become FAQ markup, and empty ones are dropped', () => {
  const ld = faqJsonLd([{ question: 'Is it serious?', answer: 'Usually not.' }, { question: '', answer: 'x' }])
  assert.equal(ld.mainEntity.length, 1)
  assert.equal(ld.mainEntity[0].acceptedAnswer.text, 'Usually not.')
  assert.equal(faqJsonLd([]), null)
})

test('breadcrumbs are numbered from 1', () => {
  const ld = breadcrumbJsonLd([{ name: 'Home', url: 'https://a/' }, { name: 'Blog', url: 'https://a/blog' }])
  assert.deepEqual(ld.itemListElement.map((i) => i.position), [1, 2])
})

test('JSON-LD text can never close its own script tag', () => {
  assert.ok(!jsonLdString({ a: '</script><script>alert(1)</script>' }).includes('</script>'))
})
