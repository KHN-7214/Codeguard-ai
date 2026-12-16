import {format} from 'prettier/standalone'
import babel from 'prettier/plugins/babel'
import estree from 'prettier/plugins/estree'
window.formatSource=async (source,language)=>{
  if(language==='JSON')JSON.parse(source)
  const parser={JavaScript:'babel',TypeScript:'babel-ts',JSON:'json-stringify'}[language]
  return format(source,{parser,plugins:[babel,estree],printWidth:88})
}
