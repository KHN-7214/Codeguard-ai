import ts from 'typescript'
export function transpile(source){
 const r=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS},reportDiagnostics:true,fileName:'main.ts'})
 const d=r.diagnostics?.find(d=>d.category===ts.DiagnosticCategory.Error)
 if(d)throw Error('Line '+(1+d.file.getLineAndCharacterOfPosition(d.start).line)+' · '+ts.flattenDiagnosticMessageText(d.messageText,' '))
 return r.outputText
}
