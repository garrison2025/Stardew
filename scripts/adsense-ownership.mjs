import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';

// AdSense ownership verification only. Neither file executes third-party code.
export function publisherId(raw){
 if(raw===undefined||raw==='')return null;
 assert.equal(typeof raw,'string');
 assert.match(raw,/^(?:ca-)?pub-[0-9]{16}$/,'ADSENSE_PUBLISHER_ID must be the account’s actual publisher ID');
 const id=raw.replace(/^ca-/,'');
 assert.notEqual(id,'pub-0000000000000000','Placeholder publisher IDs are forbidden');
 return id;
}
export function addOwnershipVerification(root,id,mode,identity,release){
 const publisher=publisherId(id);
 if(mode!=='free-index'||publisher===null)return {written:false};
 assert.equal(identity.canonicalOrigin,'https://stardewvalleyfarmplanner.com');
 assert.equal(identity.advertisingOrigin,identity.canonicalOrigin);
 assert.equal(release.adsEnabled,false);
 assert.equal(identity.thirdPartyScriptsAllowed,false);
 const file=join(root,'index.html'),ads=join(root,'ads.txt');
 const html=readFileSync(file,'utf8');
 assert.match(html,/<link rel="canonical" href="https:\/\/stardewvalleyfarmplanner\.com\/">/);
 assert.match(html,/<meta name="robots" content="index,follow">/);
 assert.ok(!/google-adsense-account|adsbygoogle|pagead2\.googlesyndication\.com/i.test(html),'Unexpected existing AdSense integration');
 assert.ok(!existsSync(ads),'Review existing ads.txt before changing it');
 assert.ok(html.includes('</head>'));
 writeFileSync(file,html.replace('</head>','<meta name="google-adsense-account" content="ca-'+publisher+'"></head>'));
 writeFileSync(ads,'google.com, '+publisher+', DIRECT, f08c47fec0942fa0\n');
 return {written:true,ownershipVerificationOnly:true,adsEnabled:false};
}
