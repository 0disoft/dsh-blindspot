import test from 'node:test'
import assert from 'node:assert/strict'
import {policyFingerprint} from '../src/fingerprint.mjs'

test('attempts and journals retain the original policy identity across settings changes',()=>{
  const config={checker:'text/code-points@3',maxAttempts:2}
  /** @type {Parameters<typeof policyFingerprint>[0]} */
  const session={config,mode:'repair',attribution:'on',reuse:'off'}
  const original='cce76011f3ffc31e1a4a0d9026315c6722ab76b0857900fb4e06c1ee966b13f7'
  assert.equal(policyFingerprint(session),original)
  assert.notEqual(policyFingerprint({...session,config:{...config,maxAttempts:1}}),original)
  assert.notEqual(policyFingerprint({...session,mode:'verify'}),original)
  assert.notEqual(policyFingerprint({...session,attribution:'off'}),original)
  assert.notEqual(policyFingerprint({...session,reuse:'on'}),original)
  assert.notEqual(policyFingerprint({...session,reuse:'blocked'}),original)
})
