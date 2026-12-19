// @vitest-environment node
import { readFileSync } from 'node:fs';

test('the page has a description for search engines', () => {
  const html = readFileSync('index.html', 'utf8');
  expect(html).toMatch(/<meta\s+name="description"\s+content="[^"]{50,160}"/);
});

test('robots.txt is a real file that allows crawling', () => {
  const robots = readFileSync('public/robots.txt', 'utf8');
  expect(robots).toMatch(/^User-agent: \*/m);
  expect(robots).toMatch(/^Allow: \//m);
});
