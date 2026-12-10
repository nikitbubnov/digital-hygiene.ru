import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

const visit = async CHECKOUT_URL => {
 const reply=await worker.fetch(new Request('https://example.test/'),{PREVIEW_OPEN:'0',CHECKOUT_URL});
 assert.equal(reply.status,200);
 return reply.text();
};
const noLink=await visit('');
assert.doesNotMatch(noLink,/data-checkout-url=/);
assert.match(noLink,/data-preview="0"/);
assert.match(noLink,/src="access\.js(?:\?|")/);
assert.doesNotMatch(noLink,/src="full-quiz\.js(?:\?|")/);
const configured=await visit('https://pay.example/checkout?product=dh&source=site');
assert.match(configured,/data-checkout-url="https:\/\/pay\.example\/checkout\?product=dh&amp;source=site"/);
for (const unsafe of ['javascript:alert(1)','http://pay.example','https://user:pass@pay.example']) {
 assert.doesNotMatch(await visit(unsafe),/data-checkout-url=/);
}
console.log('Public checkout setting, safe fallback and server-gated entry passed.');
