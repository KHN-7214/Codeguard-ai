import {parse} from '@babel/parser'

export function scanScript(source,language){
  const lines=source.split('\n'), results=[]
  let file
  try{
    file=parse(source,{sourceType:'unambiguous',errorRecovery:true,
      plugins:language==='TypeScript'?['typescript']:['jsx']})
  } catch(error){file={errors:[error]}}
  if(file.errors.length)return file.errors.slice(0,100).map(e=>({
    type:'Error',n:Math.max(0,(e.loc?.line||1)-1),title:language+' syntax',
    msg:e.message,hint:'Inspect the marked expression and the previous line. Match quotes and brackets before running the checks again.'
  }))
  function report(node,title,msg,hint,replacement,type='Warning'){
    results.push({n:node.loc.start.line-1,title,msg,hint,replacement,type})
  }
  function replaceToken(node,length,next){
    const {line,column}=node.loc.start,old=lines[line-1]
    return old.slice(0,column)+next+old.slice(column+length)
  }
  function operatorEdit(node,newOp){
    const {left,right,operator}=node
    if(node.loc.start.line!==right.loc.start.line)return
    const between=source.slice(left.end,right.start)
    if(between.trim()!==operator)return
    const offset=left.loc.end.column+between.indexOf(operator)
    const row=lines[left.loc.end.line-1]
    return row.slice(0,offset)+newOp+row.slice(offset+operator.length)
  }
  const queue=[file.program]
  while(queue.length && results.length<100){
    const node=queue.pop()
    if(node.type==='VariableDeclaration'&&node.kind==='var'){
      report(node,'Function-scoped variable','var escapes block scope.','Check for hoisting or repeated declarations before changing scope.',replaceToken(node,3,'let'))
    }
    if(node.type==='BinaryExpression'){
      const {operator,left,right}=node
      if(['==','!='].includes(operator)){
        const nullable=[left,right].some(x=>x.type==='NullLiteral'||(x.type==='Identifier'&&x.name==='undefined'))
        report(node,'Loose equality comparison','Coercion may change the comparison.',nullable?'This check may intentionally match both null and undefined. Decide which cases to accept.': 'Check operand types before using strict equality.',nullable?undefined:operatorEdit(node,operator+'='))
      }
      if(['/','%'].includes(operator)&&right.type==='NumericLiteral'&&right.value===0){
        report(right,'Division by zero','A numeric zero divisor can produce Infinity or NaN.','Check the divisor before evaluating this expression.',undefined,'Error')
        const row=lines[right.loc.start.line-1]
        results.at(-1).divisor=[row.slice(0,right.loc.start.column),row.slice(right.loc.end.column)]
      }
    }
    if(['IfStatement','WhileStatement','DoWhileStatement','ForStatement'].includes(node.type)){
      const test=node.test
      if(test?.type==='AssignmentExpression'&&test.operator==='='&&!test.extra?.parenthesized){
        report(test,'Assignment in condition','This assigns instead of comparing.','Only apply this if a comparison is intended.',operatorEdit(test,'==='),'Error')
      }
      if(node.body?.type==='EmptyStatement')report(node.body,'Empty control body','A semicolon ends the control statement.','Check whether the body should contain a block.')
      if(node.consequent?.type==='EmptyStatement')report(node.consequent,'Empty control body','A semicolon ends the control statement.','Check whether the body should contain a block.')
      if(node.consequent?.type==='BlockStatement'&&!node.consequent.body.length&&!node.consequent.innerComments?.length){
        report(node,'Empty if block','The condition is checked, but nothing happens when it is true.','Restore the intended statement or remove the condition if it has no purpose.')
      }
    }
    if(node.type==='BlockStatement'){
      const i=node.body.findIndex(x=>['ReturnStatement','ThrowStatement','BreakStatement','ContinueStatement'].includes(x.type))
      if(i>=0&&node.body[i+1]&&node.body[i+1].type!=='FunctionDeclaration'){
        report(node.body[i+1],'Unreachable statement','An earlier statement exits this block.','Move intended work before the exit, or check whether the exit needs a condition.')
      }
    }
    for(const key of Object.keys(node)){
      if(['loc','extra','leadingComments','trailingComments','innerComments'].includes(key))continue
      const child=node[key]
      if(Array.isArray(child)){
        for(let i=child.length-1;i>=0;i--)if(child[i]?.type)queue.push(child[i])
      }else if(child?.type)queue.push(child)
    }
  }
  return results.sort((a,b)=>a.n-b.n)
}
