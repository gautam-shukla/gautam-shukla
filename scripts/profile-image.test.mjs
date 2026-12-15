import test from 'node:test';
import assert from 'node:assert/strict';
import { inlineSvgImages } from './build-profile-image.mjs';

test('inlines relative image hrefs using the resolver', () => {
  const svg = '<svg><image href="gautam-asset.png" x="0" y="0"/></svg>';
  const out = inlineSvgImages(svg, (href) => `data:image/png;base64,${href.length}`);
  assert.equal(out, '<svg><image href="data:image/png;base64,16" x="0" y="0"/></svg>');
});

test('leaves existing data URIs and https URLs untouched', () => {
  const svg = '<svg><image href="data:image/png;base64,AAA"/><image href="https://example.com/a.png"/></svg>';
  let called = false;
  const out = inlineSvgImages(svg, () => {
    called = true;
    return 'data:image/png;base64,BBB';
  });
  assert.equal(called, false);
  assert.equal(out, svg);
});
