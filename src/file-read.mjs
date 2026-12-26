import {closeSync,constants,fstatSync,openSync,readSync} from 'node:fs'

/**
 * The caller has already checked the path and its size limit.
 * @param {string} file
 * @param {import('node:fs').Stats} stat
 * @param {string} changed
 */
export function readChecked(file,stat,changed){
  const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0))
  try{
    const opened=fstatSync(fd)
    if(!opened.isFile()||opened.nlink!==1||opened.dev!==stat.dev||opened.ino!==stat.ino||opened.size!==stat.size)
      throw Error(changed)
    // The extra byte detects growth between fstat and read.
    const bytes=Buffer.alloc(stat.size+1)
    if(readSync(fd,bytes,0,bytes.length,0)!==stat.size)throw Error(changed)
    return bytes.subarray(0,stat.size)
  }finally{closeSync(fd)}
}
