import {basicSetup} from 'codemirror'
import {EditorView,keymap,Decoration,DecorationSet} from '@codemirror/view'
import {Compartment,EditorState,StateEffect,StateField,Prec,Extension} from '@codemirror/state'
import {undo,redo,indentWithTab,isolateHistory} from '@codemirror/commands'
import {openSearchPanel} from '@codemirror/search'
import {completeAnyWord,snippetCompletion,CompletionContext} from '@codemirror/autocomplete'
import {StreamLanguage,indentRange,indentUnit,syntaxTree} from '@codemirror/language'
import {oneDark} from '@codemirror/theme-one-dark'
import {python} from '@codemirror/lang-python'
import {javascript} from '@codemirror/lang-javascript'
import {java} from '@codemirror/lang-java'
import {go} from '@codemirror/lang-go'
import {php} from '@codemirror/lang-php'
import {cpp} from '@codemirror/lang-cpp'
import {json} from '@codemirror/lang-json'
import {c,csharp} from '@codemirror/legacy-modes/mode/clike'

const snippets: Record<string,string[]> = {
 Python:['def ${name}(${args}):\n\t${pass}', 'for ${item} in ${items}:\n\t${pass}', 'if ${condition}:\n\t${pass}'],
 JavaScript:['function ${name}(${args}) {\n\t${}\n}', 'for (const ${item} of ${items}) {\n\t${}\n}'],
 TypeScript:['function ${name}(${arg}: ${number}): ${number} {\n\t${}\n}'],
 Go:['func ${name}() {\n\t${}\n}', 'for ${i} := 0; ${i} < ${n}; ${i}++ {\n\t${}\n}'],
 PHP:['function ${name}() {\n\t${}\n}']
}
for(const name of ['C','C++','Java','C#'])snippets[name]=['for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n\t${}\n}', 'if (${condition}) {\n\t${}\n}']
const patterns:Record<string,string[]>={
 Python:['try:\n\t${pass}\nexcept ${ValueError} as exc:\n\tprint(exc)','with open(${path}) as f:\n\t${data} = f.read()'],
 JavaScript:['const ${name} = (${value}) => ${value}', 'async function ${load}() {\n\t${}\n}'],
 TypeScript:['interface ${Model} {\n\t${id}: number\n}'],
 Java:['public static void main(String[] args) {\n\t${}\n}'],
 'C++':['for (const auto& ${item} : ${items}) {\n\t${}\n}'],
 C:['printf("${%d}\\n", ${value});'],
 'C#':['foreach (var ${item} in ${items}) {\n\t${}\n}'],
 Go:['if err != nil {\n\treturn err\n}'],
 PHP:['foreach ($items as $item) {\n\t${}\n}']
}
for(const [key,items] of Object.entries(patterns))snippets[key].push(...items)
function templates(mode:string,ctx:CompletionContext){
 const word=ctx.matchBefore(/\w*/)
 if(!word||(!ctx.explicit&&word.from===word.to))return null
 const options=(snippets[mode]||[]).map(body=>snippetCompletion(body,{label:body.split(/[ (:]/)[0]+' block',detail:mode,info:body.replace(/\$\{([^}]*)\}/g,'$1'),type:'snippet',boost:3}))
 return {from:word.from,options}
}

const keywords:Record<string,string> = {
 Python:'print input range len enumerate zip list dict set tuple int float str sum min max sorted isinstance import return raise yield True False None',
 JavaScript:'console const let function return async await Promise JSON Math Array Object Map Set undefined null true false',
 TypeScript:'interface type extends implements readonly string number boolean unknown never const function return Promise console',
 C:'int char double float long void struct sizeof malloc free printf scanf return include',
 'C++':'std cout cin vector string auto const class public private namespace include return',
 Java:'class public private static void int String System ArrayList HashMap return new throws',
 'C#':'class public static void var string int Console List Dictionary using return new',
 Go:'package import func var const type struct interface defer range make append len fmt return',
 PHP:'echo print function return class public private array foreach isset count strlen null true false',
 JSON:'true false null'
}
function languageWords(mode:string,ctx:CompletionContext){
 const word=ctx.matchBefore(/[A-Za-z_][A-Za-z_0-9]*|$/)
 if(!word||(!ctx.explicit&&word.from===word.to))return null
 if(/Comment|String/.test(syntaxTree(ctx.state).resolveInner(ctx.pos,-1).name))return null
 return {from:word.from,options:(keywords[mode]||'').split(' ').filter(Boolean).map(label=>({label,type:'keyword',detail:mode})),validFor:/^\w*$/}
}
const modes:Record<string,Extension>={
  JavaScript:javascript(),TypeScript:javascript({typescript:true}),Python:python(),
  Java:java(),Go:go(),PHP:php({plain:true}),JSON:json(),C:StreamLanguage.define(c),
  'C++':cpp(),'C#':StreamLanguage.define(csharp)
}
const language=new Compartment(),theme=new Compartment()
const marks=StateEffect.define<DecorationSet>()
const highlights=StateField.define<DecorationSet>({
  create:()=>Decoration.none,
  update(old,tr){
    if(tr.docChanged)return Decoration.none
    return tr.effects.find(e=>e.is(marks))?.value ?? old
  },
  provide:field=>EditorView.decorations.from(field)
})
type Finding={n:number,type:string}
function mountEditor(parent:HTMLElement,changed:()=>void,analyze:()=>void){
  let mode='JavaScript',revision=0
  const completeTemplate=(ctx:CompletionContext)=>templates(mode,ctx)
  const style=()=>document.body.classList.contains('light')?[]:oneDark
  const stats=(s:EditorState)=>{
    const cursor=s.selection.main.head,line=s.doc.lineAt(cursor)
    document.getElementById('position')!.textContent='Ln '+line.number+', Col '+(cursor-line.from+1)
    document.getElementById('lines')!.textContent=s.doc.lines+' lines'
  }
  const state=(doc:string)=>EditorState.create({doc,extensions:[
    Prec.highest(keymap.of([{key:'Mod-Enter',run:()=>{analyze();return true}}])),
    basicSetup, keymap.of([indentWithTab]), highlights,
    EditorView.contentAttributes.of({'aria-label':'Source code',spellcheck:'false'}),
    EditorState.languageData.of(()=>[{autocomplete:completeAnyWord},{autocomplete:completeTemplate},{autocomplete:(ctx:CompletionContext)=>languageWords(mode,ctx)}]),
    language.of([modes[mode],indentUnit.of('  ')]), theme.of(style()),
    EditorView.updateListener.of(u=>{
      if(u.selectionSet||u.docChanged)stats(u.state)
      if(u.docChanged){
        const id=++revision
        queueMicrotask(()=>{if(id===revision)changed()})
      }
    })
  ]})
  const view=new EditorView({parent,state:state('')})
  new MutationObserver(()=>view.dispatch({effects:theme.reconfigure(style())}))
    .observe(document.body,{attributes:true,attributeFilter:['class']})
  return {
    get value(){return view.state.doc.toString()},
    set value(src:string){revision++;view.setState(state(src));stats(view.state)},
    focus:()=>view.focus(),
    select(){view.focus();view.dispatch({selection:{anchor:0,head:view.state.doc.length}})},
    jump(n:number){
      const line=view.state.doc.line(Math.min(view.state.doc.lines,n+1))
      view.focus()
      view.dispatch({selection:{anchor:line.from,head:line.to},scrollIntoView:true})
    },
    draw(name:string,items:Finding[]){
      const effects:StateEffect<unknown>[]=[]
      if(mode!==name){mode=name;effects.push(language.reconfigure([modes[name],indentUnit.of(name==='Python'?'    ':name==='Go'?'\t':'  ')]))}
      const seen=new Set<number>()
      const rows=items.filter(x=>x.n>=0&&x.n<view.state.doc.lines&&!seen.has(x.n)&&seen.add(x.n))
      effects.push(marks.of(Decoration.set(rows.map(x=>Decoration.line({class:'finding '+x.type})
        .range(view.state.doc.line(x.n+1).from)),true)))
      view.dispatch({effects})
    },
    replace(src:string){
      view.dispatch({changes:{from:0,to:view.state.doc.length,insert:src},annotations:isolateHistory.of('full')})
      revision++
    },
    history(back:boolean){
      const moved=(back?undo:redo)(view)
      revision++
      view.focus()
      return moved
    },
    reindent(){
      const changes=indentRange(view.state,0,view.state.doc.length)
      if(!changes.empty)view.dispatch({changes,annotations:isolateHistory.of('full')})
      view.focus()
    },
    search(){openSearchPanel(view)}
  }
}
Object.assign(window,{mountEditor})
