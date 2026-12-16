// Preserve offsets, strings and comments while adapting common JSCPP spellings.
export function prepareNative(text,language,input){
  const mask=text.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,s=>s.replace(/[^\n]/g,' '))
  const main=/\bint\s+main\s*\(\s*(?:void\s*)?\)\s*\{/.exec(mask)
  if(!main)throw Error('Entry point: Use int main() or int main(void) with a function body.')
  if(language==='C'&&/(?:\bstd\s*::|#\s*include\s*<iostream>)/.test(mask))
    throw Error('Language mismatch: Select C++ to use iostream.')
  if(!input.trim() && /\b(?:scanf\s*\(|cin\s*>>)/.test(mask))
    throw Error('Input required: Open Console and enter the values your program reads, separated by spaces or new lines.')
  const edits=[]
  const param=/\bvoid\b/.exec(main[0])
  if(param)edits.push([main.index+param.index,4,'    '])
  if(language==='C++'){
    for(const m of mask.matchAll(/\bstd[ \t]*::[ \t]*(?=(?:cin|cout|endl)\b)/g))
      edits.push([m.index,m[0].length,' '.repeat(m[0].length)])
  }
  let depth=1
  for(let i=main.index+main[0].length;i<mask.length;i++){
    if(mask[i]==='{')depth++
    if(mask[i]==='}'&&--depth===0){
      // Falling off the end of main returns zero in C99 and C++.
      edits.push([i,0,' return 0; '])
      break
    }
  }
  let result='',index=0
  for(const [at,length,value] of edits.sort((a,b)=>a[0]-b[0])){
    result+=text.slice(index,at)+value
    index=at+length
  }
  return result+text.slice(index)
}
export function explainNative(error){
  if(error.includes('cannot find library:'))return error+'\nThis header is unavailable in the browser interpreter. Try stdio.h or iostream.'
  if(error.includes('Parsing Failure:')){
    const where=error.match(/line \d+ \(column \d+\)/)?.[0]||'unknown position'
    return 'Syntax or unsupported feature at '+where+'.\nCheck punctuation, missing expressions and brackets. Some valid compiler features are unavailable here.'
  }
  if(error.includes('overflow of Infinity'))return error+'\nCheck whether a divisor became zero.'
  return error
}
