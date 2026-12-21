import {createHash} from 'node:crypto'

/** @param {string | Uint8Array} value */
export const digest=value=>createHash('sha256').update(value).digest('hex')

/** @param {{config:object,mode:'repair'|'verify',attribution:'on'|'off',reuse:'on'|'off'|'blocked'}} session */
export function policyFingerprint(session){
  // Field order is part of the persisted journal format.
  return digest(JSON.stringify([session.config,session.mode,session.attribution,session.reuse]))
}
