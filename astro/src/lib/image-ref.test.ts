import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyImageErrors, imageName } from './image-ref.ts';
import { bucketFolder, shared, siteConfig } from '../../site.config.ts';
import { imageBaseUrl as base } from './bucket.ts';

test('an image name is kept as is', () => {
  assert.equal(imageName('blog/meta-tags-html/cover.png'), 'blog/meta-tags-html/cover.png');
});

test('an asset bucket URL, as the CMS stores it, becomes its image name', () => {
  assert.equal(imageName(`${base}blog/seo-guide-cover.webp`), 'blog/seo-guide-cover.webp');
});

test('any other URL is rejected', () => {
  assert.throws(() => imageName('https://elsewhere.test/cover.png'), /asset bucket/);
  // Another client's folder in the same bucket
  assert.throws(() => imageName(`${shared.bucket.publicUrl}/other-site.com/assets/img/x.png`), /asset bucket/);
});

test("the site's bucket folder is its domain, without www", () => {
  assert.equal(bucketFolder('https://acme.com.br'), 'acme.com.br');
  assert.equal(bucketFolder('https://www.acme.com.br/'), 'acme.com.br');
  assert.equal(base, `${shared.bucket.publicUrl}/${bucketFolder(siteConfig.url)}/assets/img/`);
});

test('body images from the asset bucket with a description pass', () => {
  assert.deepEqual(bodyImageErrors(`Text\n\n![Gmail settings](${base}docs/gmail-send-as.png)\n`), []);
  assert.deepEqual(bodyImageErrors(`[![Gmail settings](${base}docs/a.png "Title")](https://gmail.com)`), []);
});

test('a body image without a description is reported', () => {
  assert.deepEqual(bodyImageErrors(`![](${base}docs/gmail-send-as.png) and ![  ](${base}docs/x.png)`), [
    `image ${base}docs/gmail-send-as.png has no description`,
    `image ${base}docs/x.png has no description`,
  ]);
});

test('a body image outside the asset bucket is reported', () => {
  assert.deepEqual(bodyImageErrors('![X](https://elsewhere.test/x.png)'), [
    'image https://elsewhere.test/x.png is not in the asset bucket (upload it in the CMS)',
  ]);
});
