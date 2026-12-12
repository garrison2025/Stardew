import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {nativeHeaders, withEligibleAdStorage} from './isolated-social-bar.mjs';
import {canonicalFor} from './production-seo.mjs';

export function publisherId(raw) {
  if (raw === undefined || raw === '') return null;
  assert.equal(typeof raw, 'string');
  assert.match(raw, /^(?:ca-)?pub-[0-9]{16}$/, 'ADSENSE_PUBLISHER_ID must be the account’s actual publisher ID');
  const id = raw.replace(/^ca-/, '');
  assert.notEqual(id, 'pub-0000000000000000', 'Placeholder publisher IDs are forbidden');
  return id;
}

export function adsenseSellerRecord(publisher) {
  return 'google.com, ' + publisher + ', DIRECT, f08c47fec0942fa0';
}

export function adsenseMeta(publisher) {
  return '<meta name="google-adsense-account" content="ca-' + publisher + '">';
}

export function adsenseTag(publisher) {
  return '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-' +
    publisher + '" crossorigin="anonymous"></script>';
}

export function addOwnershipVerification(root, id, mode, identity, release, pages) {
  const publisher = publisherId(id);
  if (mode !== 'free-index' || publisher === null) return {written: false};
  assert.equal(identity.canonicalOrigin, 'https://stardewvalleyfarmplanner.com');
  assert.equal(identity.advertisingOrigin, identity.canonicalOrigin);
  assert.equal(release.adsEnabled, false);
  assert.equal(identity.thirdPartyScriptsAllowed, false);

  const placement = '<template id="ff-adsense-tag">' + adsenseTag(publisher) + '</template>';
  const loader = withEligibleAdStorage(identity.canonicalOrigin, '[data-ff-adsense]',
    "const original=document.getElementById('ff-adsense-tag').content.querySelector('script');" +
    "const script=document.createElement('script');script.async=true;script.crossOrigin=original.crossOrigin;" +
    "script.setAttribute('data-ff-adsense','');script.src=original.src;document.head.append(script);");
  const scriptEnabled = identity.adsenseScriptEnabled !== false;
  const headCode = adsenseMeta(publisher) + (scriptEnabled ? placement + '<script data-cfasync="false">' + loader + '</script>' : '');
  const updates = pages.map(page => {
    const file = join(root, page.slug, 'index.html');
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes('</head>'));
    assert.doesNotMatch(html, /google-adsense-account|adsbygoogle|pagead2\.googlesyndication\.com/i);
    if (page.path === '/') {
      assert.ok(html.includes('<link rel="canonical" href="' + canonicalFor(page, identity.canonicalOrigin) + '">'));
      assert.ok(html.includes('<meta name="robots" content="index,follow">'));
    }
    return [file, html.replace('</head>', headCode + '</head>')];
  });

  const ads = join(root, 'ads.txt');
  const existing = existsSync(ads) ? readFileSync(ads, 'utf8') : '';
  const line = adsenseSellerRecord(publisher);
  if (!existing.split(/\r?\n/).includes(line)) {
    writeFileSync(ads, existing.trimEnd() + (existing.trimEnd() ? '\n' : '') + line + '\n');
  }
  for (const [file, html] of updates) writeFileSync(file, html);
  if (scriptEnabled && identity.nativeSocialBar !== true) {
    const headers = join(root, '_headers');
    writeFileSync(headers, readFileSync(headers, 'utf8') + nativeHeaders(identity.canonicalOrigin, pages));
  }
  return {written: true, publicPages: pages.length, scriptEnabled, legacyStorageGate: scriptEnabled};
}
