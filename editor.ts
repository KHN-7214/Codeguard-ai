import {basicSetup} from 'codemirror'
import {EditorView,keymap,Decoration,DecorationSet} from '@codemirror/view'
import {Compartment,EditorState,StateEffect,StateField,Prec,Extension} from '@codemirror/state'
import {undo,redo,indentWithTab,isolateHistory} from '@codemirror/commands'
import {openSearchPanel} from '@codemirror/search'
import {completeAnyWord} from '@codemirror/autocomplete'
import {StreamLanguage} from '@codemirror/language'
import {oneDark} from '@codemirror/theme-one-dark'
import {python} from '@codemirror/lang-python'
import {javascript} from '@codemirror/lang-javascript'
import {java} from '@codemirror/lang-java'
import {go} from '@codemirror/lang-go'
import {php} from '@codemirror/lang-php'
import {cpp} from '@codemirror/lang-cpp'
import {json} from '@codemirror/lang-json'
import {c,csharp} from '@codemirror/legacy-modes/mode/clike'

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
    EditorState.languageData.of(()=>[{autocomplete:completeAnyWord}]),
    language.of(modes[mode]), theme.of(style()),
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
      if(mode!==name){mode=name;effects.push(language.reconfigure(modes[name]))}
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
    search(){openSearchPanel(view)}
  }
}
Object.assign(window,{mountEditor})
