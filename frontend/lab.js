(()=>{
 const el=id=>document.getElementById(id)
 const dialog=el('localLab'),source=el('labCode'),picker=el('labFiles'),entry=el('labEntry'),out=el('labResult'),status=el('labStatus')
 const suffix={JavaScript:'js',TypeScript:'ts',Python:'py',Java:'java',C:'c','C++':'cpp','C#':'cs',Go:'go',PHP:'php'}
 const language=n=>Object.keys(suffix).find(l=>n.endsWith('.'+suffix[l]))
 let files={},current='',frames=[],step=0,traceSource=''
 const note=s=>status.textContent=s
 const strip=el('fileStrip'),state=el('draftState'),key='cg.lab.draft.v1'
 const positions=new Map()
 const tools=document.createElement('div')
 tools.className='labRow'
 const sort=document.createElement('select')
 sort.id='labSort'
 sort.setAttribute('aria-label','File order')
 sort.add(new Option('Project order','project'))
 sort.add(new Option('Name A–Z','name'))
 sort.add(new Option('File type','type'))
 sort.onchange=()=>draw(current,entry.value)
 const action=(id,label,handler)=>{
  const button=document.createElement('button')
  button.id=id
  button.textContent=label
  button.onclick=handler
  return button
 }
 const validName=n=>/^[A-Za-z_]\w{0,48}\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(n)
 function rename(){
  const old=current
  const name=prompt('Rename file, including extension. Update references manually.',old)?.trim()
  if(!name||name===old)return
  if(!validName(name))return note('Invalid filename. Try helper.py or Main.java.')
  if(Object.hasOwn(files,name))return note('That filename already exists.')
  const main=entry.value===old?name:entry.value
  files=Object.fromEntries(Object.entries(files).map(([n,v])=>[n===old?name:n,v]))
  positions.delete(old)
  current=name
  draw(name,main)
  note('Renamed '+old+' to '+name+'. Check imports and references.')
 }
 function duplicate(){
  if(Object.keys(files).length>=16)return note('Maximum 16 files.')
  const [base,ext]=current.split('.')
  let next
  for(let i=1;!next;i++){
   const tail='_copy'+(i===1?'':i)
   const candidate=base.slice(0,49-tail.length)+tail+'.'+ext
   if(!Object.hasOwn(files,candidate))next=candidate
  }
  const name=prompt('Duplicate '+current+' as',next)?.trim()
  if(name)add(name,files[current])
 }
 tools.append(action('labRename','Rename',rename),action('labDuplicate','Duplicate',duplicate),sort)
 strip.before(tools)
 // Each example runs as its own single-file project, including compiled languages.
 const examples={
  Python:[
   'print("Hello, CodeGuard!")',
   'n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)',
   'n = int(input())\nfor i in range(1, n + 1):\n    print("*" * i)'],
  JavaScript:[
   'console.log("Hello, CodeGuard!");',
   'const n = Number(require("fs").readFileSync(0, "utf8"));\nlet total = 0;\nfor (let i = 1; i <= n; i++) {\n    total += i;\n}\nconsole.log(total);',
   'const n = Number(require("fs").readFileSync(0, "utf8"));\nfor (let i = 1; i <= n; i++) {\n    console.log("*".repeat(i));\n}'],
  TypeScript:[
   'const message: string = "Hello, CodeGuard!";\nconsole.log(message);',
   'declare function require(name: string): any;\nconst n: number = Number(require("fs").readFileSync(0, "utf8"));\nlet total: number = 0;\nfor (let i = 1; i <= n; i++) {\n    total += i;\n}\nconsole.log(total);',
   'declare function require(name: string): any;\nconst n: number = Number(require("fs").readFileSync(0, "utf8"));\nfor (let i = 1; i <= n; i++) {\n    console.log("*".repeat(i));\n}'],
  C:[
   'puts("Hello, CodeGuard!");',
   'int n, total = 0;\nif (scanf("%d", &n) != 1) return 1;\nfor (int i = 1; i <= n; i++) total += i;\nprintf("%d\\n", total);',
   'int n;\nif (scanf("%d", &n) != 1) return 1;\nfor (int i = 1; i <= n; i++) {\n    for (int j = 0; j < i; j++) printf("*");\n    printf("\\n");\n}'],
  'C++':[
   'std::cout << "Hello, CodeGuard!\\n";',
   'int n, total = 0;\nif (!(std::cin >> n)) return 1;\nfor (int i = 1; i <= n; i++) total += i;\nstd::cout << total << "\\n";',
   'int n;\nif (!(std::cin >> n)) return 1;\nfor (int i = 1; i <= n; i++) {\n    std::cout << std::string(i, \'*\') << "\\n";\n}'],
  Java:[
   'System.out.println("Hello, CodeGuard!");',
   'int n = new java.util.Scanner(System.in).nextInt();\nint total = 0;\nfor (int i = 1; i <= n; i++) total += i;\nSystem.out.println(total);',
   'int n = new java.util.Scanner(System.in).nextInt();\nfor (int i = 1; i <= n; i++) {\n    System.out.println("*".repeat(i));\n}'],
  'C#':[
   'Console.WriteLine("Hello, CodeGuard!");',
   'int n = int.Parse(Console.ReadLine());\nint total = 0;\nfor (int i = 1; i <= n; i++) total += i;\nConsole.WriteLine(total);',
   'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++) {\n    Console.WriteLine(new string(\'*\', i));\n}'],
  Go:[
   'fmt.Println("Hello, CodeGuard!")',
   'var n int\nfmt.Scan(&n)\ntotal := 0\nfor i := 1; i <= n; i++ {\n    total += i\n}\nfmt.Println(total)',
   'var n int\nfmt.Scan(&n)\nfor i := 1; i <= n; i++ {\n    for j := 0; j < i; j++ {\n        fmt.Print("*")\n    }\n    fmt.Println()\n}'],
  PHP:[
   'echo "Hello, CodeGuard!\\n";',
   '$n = (int) fgets(STDIN);\n$total = 0;\nfor ($i = 1; $i <= $n; $i++) $total += $i;\necho $total, "\\n";',
   '$n = (int) fgets(STDIN);\nfor ($i = 1; $i <= $n; $i++) {\n    echo str_repeat("*", $i), "\\n";\n}']
 }
 function templateCode(l,i){
  const body=examples[l][i]
  const indent=spaces=>body.split('\n').map(line=>' '.repeat(spaces)+line).join('\n')
  if(l==='Java')return 'public class Main {\n    public static void main(String[] args) {\n'+indent(8)+'\n    }\n}'
  if(l==='Go')return 'package main\n\nimport "fmt"\n\nfunc main() {\n'+indent(4)+'\n}'
  if(l==='PHP')return '<?php\n'+body
  if(l==='C'||l==='C++')return (l==='C'?'#include <stdio.h>':'#include <iostream>\n#include <string>')+'\n\nint main(void) {\n'+indent(4)+'\n    return 0;\n}'
  return body
 }
 const samples=[['Hello world','','Hello, CodeGuard!'],['Sum 1 to n','5','15'],['Star triangle','4','*\n**\n***\n****']]
 const lessons=[]
 function lesson(title,topic,level,why,cost,tests,code){
  lessons.push({title,topic,level,why,cost,tests,code})
 }
 lesson('Maximum subarray','Arrays','Medium','Keep the best sum ending here. Restart at the current number if the earlier sum would hurt. Enter one or more integers.','O(n) time · O(1) extra space after reading',[
  ['-2 3 -1 4 -6','6'],['-9 -3 -8','-3'],['7','7']],`a = list(map(int, input().split()))
best = ending = a[0]
for i in range(1, len(a)):
    ending = max(a[i], ending + a[i])
    best = max(best, ending)
print(best)`)
 lesson('Palindrome','Strings','Easy','Compare letters from opposite ends, ignoring case. Spaces and punctuation count.','O(n) time · O(n) space',[
  ['Level','YES'],['code','NO'],['a','YES']],`word = input().lower()
print("YES" if word == word[::-1] else "NO")`)
 lesson('Binary search','Searching','Easy','Enter sorted integers, then a target on line two. Halve the search interval until the target is found. Print a zero-based index or -1.','O(log n) search · O(1) extra space',[
  ['2 5 8 11 14\n11','3'],['2 4\n3','-1'],['7\n7','0']],`a = list(map(int, input().split()))
target = int(input())
left, right = 0, len(a) - 1
answer = -1
while left <= right:
    mid = (left + right) // 2
    if a[mid] == target:
        answer = mid
        break
    if a[mid] < target:
        left = mid + 1
    else:
        right = mid - 1
print(answer)`)
 lesson('Insertion sort','Sorting','Easy','Grow a sorted prefix. Shift larger values right to make room for each new key.','O(n²) worst time · O(1) extra sorting space',[
  ['4 1 3 2','1 2 3 4'],['3 -1 3','-1 3 3'],['7','7']],`a = list(map(int, input().split()))
for i in range(1, len(a)):
    key = a[i]
    j = i - 1
    while j >= 0 and a[j] > key:
        a[j + 1] = a[j]
        j -= 1
    a[j + 1] = key
print(*a)`)
 lesson('Recursive GCD','Recursion','Easy','Replace the pair with the divisor and remainder. When the remainder reaches zero, return the last divisor.','O(log n) time and stack for positive integers up to n',[
  ['48 18','6'],['17 13','1'],['9 0','9']],`def gcd(a, b):
    if b == 0:
        return abs(a)
    return gcd(b, a % b)

print(gcd(*map(int, input().split())))`)
 lesson('Reverse a linked list','Linked lists','Medium','Build nodes from the input. Save the next node before redirecting each link toward the previous node.','O(n) time · O(1) extra reversal space',[
  ['1 2 3','3 2 1'],['8','8'],['a b c d','d c b a']],`class Node:
    def __init__(self, value, link):
        self.value = value
        self.link = link

head = None
for value in reversed(input().split()):
    head = Node(value, head)
prev = None
while head:
    following = head.link
    head.link = prev
    prev = head
    head = following
while prev:
    print(prev.value, end=" " if prev.link else "\\n")
    prev = prev.link`)
 lesson('Balanced brackets','Stacks','Medium','Push opening brackets. Each closing bracket must match the most recent opening bracket. Ignore other characters.','O(n) time · O(n) space',[
  ['{[()]}','YES'],['([)]','NO'],['((a)','NO']],`stack = []
pairs = {")": "(", "]": "[", "}": "{"}
valid = True
for c in input():
    if c in "([{":
        stack.append(c)
    elif c in pairs and (not stack or stack.pop() != pairs[c]):
        valid = False
        break
print("YES" if valid and not stack else "NO")`)
 lesson('Service queue','Queues','Easy','Enter names and a minus sign for each service request. Remove the oldest name first, or print EMPTY if nobody is waiting.','O(n) time · O(n) space',[
  ['Ada Sam - -','Ada\nSam'],['-','EMPTY'],['A B - C -','A\nB']],`from collections import deque

queue = deque()
for item in input().split():
    if item == "-":
        print(queue.popleft() if queue else "EMPTY")
    else:
        queue.append(item)`)
 lesson('Inorder traversal','Trees','Medium','Enter a complete binary tree in level order. Visit the left child, the node, then the right child.','O(n) time · O(log n) call stack',[
  ['4 2 6 1 3 5 7','1 2 3 4 5 6 7'],['1 2','2 1'],['9','9']],`tree = input().split()
order = []

def visit(i):
    if i >= len(tree):
        return
    visit(2 * i + 1)
    order.append(tree[i])
    visit(2 * i + 2)

visit(0)
print(*order)`)
 lesson('BFS shortest distance','Graphs','Medium','Enter vertex count, edge count, start and goal, then one undirected edge per line. Number vertices from zero. The first visit gives the shortest hop count. Unreachable goals return -1.','O(V + E) time and space',[
  ['4 3 0 3\n0 1\n1 2\n2 3','3'],['3 1 0 2\n0 1','-1'],['1 0 0 0','0']],`from collections import deque

n, m, start, goal = map(int, input().split())
graph = [[] for _ in range(n)]
for _ in range(m):
    a, b = map(int, input().split())
    graph[a].append(b)
    graph[b].append(a)
distance = [-1] * n
distance[start] = 0
queue = deque([start])
while queue:
    u = queue.popleft()
    for v in graph[u]:
        if distance[v] == -1:
            distance[v] = distance[u] + 1
            queue.append(v)
print(distance[goal])`)
 lesson('Minimum coins','Dynamic programming','Medium','Enter positive coin values and a nonnegative target on the next line. Try each possible last coin using smaller solved totals. Unlimited coins are available.','O(target × coins) time · O(target) extra space',[
  ['1 3 4\n6','2'],['2 4\n7','-1'],['5\n0','0']],`coins = list(map(int, input().split()))
target = int(input())
dp = [0] + [target + 1] * target
for amount in range(1, target + 1):
    for coin in coins:
        if 0 < coin <= amount:
            dp[amount] = min(dp[amount], 1 + dp[amount - coin])
print(dp[target] if dp[target] <= target else -1)`)
 lesson('Longest common subsequence','Dynamic programming','Hard','Enter two strings on separate lines. Matching letters extend the diagonal prefix. Otherwise keep the longer result obtained by skipping one letter.','O(m × n) time and table space',[
  ['ABCBDAB\nBDCABA','4'],['abc\nxyz','0'],['aba\naba','3']],`a, b = input(), input()
dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
for i, x in enumerate(a, 1):
    for j, y in enumerate(b, 1):
        if x == y:
            dp[i][j] = 1 + dp[i - 1][j - 1]
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
print(dp[-1][-1])`)
 const panel=document.createElement('details')
 panel.innerHTML='<summary style="cursor:pointer;color:var(--mint);margin-bottom:10px">Code templates</summary><div class="labRow"><select id="sampleLang" aria-label="Template language"></select><select id="sampleTask" aria-label="Example program"></select></div>'
 tools.before(panel)
 const row=panel.querySelector('div'),choice=panel.querySelector('#sampleLang'),kind=panel.querySelector('#sampleTask')
 for(const l of Object.keys(examples))choice.add(new Option(l,l))
 samples.forEach(([title],i)=>kind.add(new Option(title,i)))
 const preview=document.createElement('pre')
 preview.hidden=true
 panel.after(preview)
 const practice=new Option('Python · Algorithms','practice')
 choice.add(practice)
 const filters=document.createElement('div')
 filters.className='labRow'
 filters.innerHTML='<input type="search" aria-label="Find an algorithm" placeholder="Search algorithms" style="max-width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"><select aria-label="Difficulty"><option>All levels</option><option>Easy</option><option>Medium</option><option>Hard</option></select>'
 const [search,level]=filters.children
 panel.insertBefore(filters,row)
 const description=document.createElement('p')
 panel.append(description)
 function describe(){
  const item=lessons[+kind.value]
  description.textContent=filters.hidden?'':kind.selectedIndex<0?'No matches. Clear search or change difficulty.':item.topic+' · '+item.level+' · '+item.title
 }
 function populate(){
  const advanced=choice.value==='practice'
  filters.hidden=!advanced
  kind.replaceChildren()
  if(advanced){
   lessons.forEach(({title,topic,level:d},i)=>{
    if((level.value==='All levels'||level.value===d)&&(title+' '+topic).toLowerCase().includes(search.value.toLowerCase().trim()))kind.add(new Option(title,i))
   })
  }else samples.forEach(([title],i)=>kind.add(new Option(title,i)))
  describe()
  use.disabled=kind.selectedIndex<0||back.disabled
 }
 choice.onchange=populate
 search.oninput=level.onchange=populate
 kind.onchange=describe
 panel.querySelector('summary').textContent='Code templates & algorithms'
 const cases=document.createElement('div')
 cases.className='labRow'
 cases.hidden=true
 preview.after(cases)
 let activeLesson=null
 const verify=action('checkCases','Check 3 cases',async()=>{
  if(!activeLesson||!entry.value)return
  clearComparison()
  const job={action:'run',language:language(entry.value),files:{...files},entry:entry.value}
  const lines=[]
  verify.disabled=use.disabled=back.disabled=true
  actions.forEach(b=>b.disabled=true)
  el('labSteps').hidden=true
  out.textContent=''
  try{
   for(const [stdin,expected] of activeLesson.tests){
    note('Checking case '+(lines.length+1)+' of 3…')
    const res=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},body:JSON.stringify({...job,input:stdin})})
    const data=await res.json()
    if(!res.ok)throw Error(data.detail)
    const actual=data.output.trim().replace(/\r\n/g,'\n')
    const ok=!data.error&&actual===expected
    lines.push((ok?'PASS':'FAIL')+' · Case '+(lines.length+1)+'\nInput: '+stdin+'\nExpected: '+expected+'\nActual: '+(data.error||actual||'(empty)'))
    out.textContent=lines.join('\n\n')
   }
   note(lines.filter(s=>s.startsWith('PASS')).length+'/3 passed · '+job.entry+' at start of check')
  }catch(e){note(e.message)}
  finally{verify.disabled=back.disabled=false;use.disabled=kind.selectedIndex<0;actions.forEach(b=>b.disabled=false)}
 })
 let original=null,baseline=''
 const input=el('labInput'),question=el('labQuestion')
 function resetView(){
  positions.clear()
  current=''
  out.textContent=''
  el('labSteps').hidden=true
 }
 function snapshot(){return JSON.stringify([files,input.value,question.value])}
 function mayLeave(){
  return !original||baseline===snapshot()||confirm('Discard example edits? Download project first to keep your code.')
 }
 const back=action('sampleBack','Return to project',()=>{
  if(!original||!mayLeave())return
  const old=original
  original=null
  resetView()
  files=old.files
  input.value=old.input
  question.value=old.question
  sort.value=old.order
  draw(old.current,old.entry)
  activeLesson=null
  cases.hidden=preview.hidden=back.hidden=true
  el('labLoad').disabled=false
  note('Original project restored.')
 })
 back.hidden=true
 const use=action('sampleTry','Try example',()=>{
  if(!mayLeave())return
  if(!original){
   save()
   original={files,current,entry:entry.value,input:input.value,question:question.value,order:sort.value}
  }
  const i=+kind.value
  activeLesson=choice.value==='practice'?lessons[i]:null
  const l=activeLesson?'Python':choice.value
  const name=(l==='Java'?'Main':'main')+'.'+suffix[l]
  resetView()
  files={[name]:activeLesson?activeLesson.code:templateCode(l,i)}
  input.value=activeLesson?activeLesson.tests[0][0]:samples[i][1]
  question.value=''
  baseline=snapshot()
  draw(name,name)
  back.hidden=preview.hidden=false
  el('labLoad').disabled=true
  cases.hidden=!activeLesson
  if(activeLesson){
   const item=activeLesson
   function loadCase(index){
    const [sample,expected]=item.tests[index]
    if(input.value!==sample&&input.value&&!item.tests.some(t=>t[0]===input.value)&&!confirm('Replace custom input?'))return
    const clean=baseline===snapshot()
    input.value=sample
    if(clean)baseline=snapshot()
    preview.textContent=item.title+' · '+item.level+'\n'+item.why+'\n'+item.cost+'\n\nCase '+(index+1)+' · Expected output\n'+expected
   }
   cases.replaceChildren(...item.tests.map((_,k)=>action('case'+k,'Case '+(k+1),()=>loadCase(k))),verify)
   loadCase(0)
  }else preview.textContent=l+' · '+samples[i][0]+'\nSample input: '+(input.value||'None')+'\nExpected output:\n'+samples[i][2]
  note('Choose Run project to test this example.')
 })
 row.append(use)
 panel.after(back)
 populate()
 let timer
 function save(){
  clearTimeout(timer)
  if(original){state.textContent='Temporary example · Download to keep edits';return}
  if(!current)return
  try{
   sessionStorage.setItem(key,JSON.stringify({files,current,entry:entry.value,order:sort.value}))
   state.textContent='Saved in this tab · Refresh recovery on'
  }catch{
   state.textContent='Draft not saved. Download project before refreshing.'
  }
 }
 function recover(){
  try{
   const raw=sessionStorage.getItem(key)
   if(!raw)return false
   const p=JSON.parse(raw)
   const names=validateProject(p)
   files=p.files
   sort.value=["name","type"].includes(p.order)?p.order:"project"
   draw(names.includes(p.current)?p.current:names[0],p.entry)
   note('Recovered your project after refresh.')
   return true
  }catch{return false}
 }
 function validateProject(p){
  const names=Object.keys(p.files)
  if(!names.length||names.length>16||names.some(n=>!/^([A-Za-z_]\w{0,48})\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(n)||typeof p.files[n]!=='string'))throw Error()
  return names
 }
 entry.onchange=()=>{clearComparison();save()}
 window.addEventListener('pagehide',save)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 dialog.addEventListener('close',save)
 function select(name){
  if(current&&Object.hasOwn(files,current)){
   positions.set(current,[source.selectionStart,source.selectionEnd,source.scrollTop,source.scrollLeft])
  }
  current=name
  source.value=files[name]
  picker.value=name
  const [a,b,y,x]=positions.get(name)||[0,0,0,0]
  source.setSelectionRange(a,b)
  source.scrollTop=y
  source.scrollLeft=x
  source.setAttribute('aria-label','Project code in '+name)
  for(const tab of strip.children){
   const active=tab.textContent===name
   tab.setAttribute('aria-pressed',String(active))
   if(active&&dialog.open)tab.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  save()
 }
 function draw(name,main){
  clearComparison()
  const names=Object.keys(files)
  const byName=(a,b)=>a.localeCompare(b,'en',{numeric:true})
  if(sort.value==='name')names.sort(byName)
  if(sort.value==='type')names.sort((a,b)=>byName(a.split('.')[1],b.split('.')[1])||byName(a,b))
  strip.replaceChildren(...names.map(n=>{
   const tab=document.createElement('button')
   tab.type='button'
   tab.textContent=n
   tab.onclick=()=>{if(n!==current)select(n);source.focus({preventScroll:true})}
   return tab
  }))
  picker.replaceChildren(...names.map(n=>new Option(n,n)))
  entry.replaceChildren(...names.filter(language).map(n=>new Option(n,n)))
  if(files[main]!==undefined&&language(main))entry.value=main
  select(name)
 }
 function add(name,value){
  if(!name)return
  if(!validName(name))return note('Use a simple filename such as helper.py or Main.java.')
  if(Object.hasOwn(files,name)||Object.keys(files).length>=16)return note('Choose a unique name. Maximum 16 files.')
  files[name]=value
  draw(name,entry.value)
  note('Editing '+name)
 }
 el('labOpen').onclick=()=>{
  if(!current&&!recover()){
   const name=lang.value==='Java'?'Main.java':'main.'+(suffix[lang.value]||'json')
   add(name,code.value)
   el('labInput').value=el('stdin').value
   note('Copied the editor into a separate project. Choose a file tab to edit it.')
  }
  if(!original){choice.value=language(current)||"Python";populate()}
  dialog.showModal()
  strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 el('labClose').onclick=()=>dialog.close()
 picker.onchange=()=>select(picker.value)
 source.oninput=()=>{
  clearComparison()
  files[current]=source.value
  state.textContent='Saving…'
  clearTimeout(timer)
  timer=setTimeout(save,250)
 }
 el('labAdd').onclick=()=>add(prompt('New filename, including extension'), '')
 el('labImport').onclick=()=>add(prompt('Name for this copy of the workspace code','copy.'+(suffix[lang.value]||'json')),code.value)
 el('labDelete').onclick=()=>{
  if(Object.keys(files).length<2)return note('Keep at least one file.')
  if(!confirm('Delete '+current+' from this project?'))return
  positions.delete(current)
  delete files[current]
  draw(Object.keys(files)[0],entry.value)
 }
 el('labSave').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({files,entry:entry.value},null,2)],{type:'application/json'}))
  a.download='codeguard-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 el('labLoad').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>500000)throw Error()
   const p=JSON.parse(await file.text()),names=validateProject(p)
   if(!confirm('Replace the current Lab project with this saved copy?'))return
   positions.clear();current='';files=p.files;draw(names[0],p.entry);note('Project loaded.')
  }catch{note('Could not read this project file.')}
 }
 function show(){
  const f=frames[step]
  el('labPrev').disabled=!step
  el('labNext').disabled=step>=frames.length-1
  el('labFrame').textContent='Step '+(step+1)+' / '+frames.length+' · Before line '+f.line+' · '+f.function+'\n'+(traceSource[f.line-1]||'')+'\n'+JSON.stringify(f.values,null,2)
 }
 el('labPrev').onclick=()=>{step--;show()}
 el('labNext').onclick=()=>{step++;show()}
 const optimize=document.createElement('button')
 optimize.dataset.lab='optimize'
 optimize.textContent='Optimize with AI'
 dialog.querySelector('[data-lab=cost]').after(optimize)
 const comparison=document.createElement('div')
 out.before(comparison)
 function clearComparison(){comparison.replaceChildren()}
 function showComparison(job,answer){
  const blocks=[...answer.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/gm)]
  if(blocks.length!==1||!blocks[0][1].trim()||answer.includes('[Answer limit reached]')){
   note('Review the response below. Comparison needs one complete code block.')
   return
  }
  const same=()=>entry.value===job.entry&&JSON.stringify(files)===JSON.stringify(job.files)
  if(!same()){note('Project changed. Request a fresh optimization.');return}
  const before=job.files[job.entry],after=blocks[0][1]
  const pair=document.createElement('div')
  pair.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:10px'
  for(const [heading,text] of [['Original',before],['Suggested',after]]){
   const col=document.createElement('div'),snippet=document.createElement('pre')
   col.style.minWidth='0'
   snippet.textContent=text
   col.append(heading+' · '+job.entry,snippet)
   pair.append(col)
  }
  const result=document.createElement('pre')
  result.textContent='Review the suggestion first. Both versions will use the same program input.'
  const test=action('compareRun','Run both versions',async()=>{
   if(!same()){clearComparison();note('Project changed. Optimize again.');return}
   const stdin=input.value
   const run=async text=>{
    const res=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},
     body:JSON.stringify({...job,action:'run',question:'',input:stdin,files:{...job.files,[job.entry]:text}})})
    const data=await res.json()
    if(!res.ok)throw Error(data.detail)
    return data
   }
   test.disabled=use.disabled=back.disabled=verify.disabled=true
   actions.forEach(b=>b.disabled=true)
   try{
    result.textContent='Running original…'
    const a=await run(before)
    result.textContent='Running suggestion…'
    const b=await run(after)
    const label=a.error||b.error?'Execution failed':[a,b].some(x=>x.output.includes('[Output truncated]'))?'Incomplete output':a.output===b.output?'Outputs match for this input only':'Outputs differ'
    result.textContent=[label,'Input\n'+(stdin||'(empty)'),...[a,b].map((r,i)=>(i?'Suggested':'Original')+' · '+r.ms+' ms including startup\n'+(r.output||'(empty)')+(r.error?'\n'+r.error:''))].join('\n\n')
   }catch(e){result.textContent=e.message}
   finally{
    test.disabled=back.disabled=verify.disabled=false
    use.disabled=kind.selectedIndex<0
    actions.forEach(b=>b.disabled=false)
   }
  })
  const download=action('saveSuggestion','Download suggestion',()=>{
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([after],{type:'text/plain'}))
   link.download=job.entry
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  })
  comparison.replaceChildren(pair,test,download,result)
 }
 const actions=dialog.querySelectorAll('[data-lab]')
 for(const btn of actions)btn.onclick=async()=>{
  if(!entry.value)return note('Add a runnable file and choose it as the entry point.')
  clearComparison()
  const action=btn.dataset.lab
  const job={action,language:language(entry.value),files:{...files},entry:entry.value,input:el('labInput').value,question:el('labQuestion').value}
  traceSource=files[entry.value].split('\n')
  el('labSteps').hidden=true
  out.textContent=''
  note('Processing '+entry.value+'…')
  verify.disabled=use.disabled=back.disabled=true
  actions.forEach(b=>b.disabled=true)
  try{
   const res=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},body:JSON.stringify(job)})
   const data=await res.json()
   if(!res.ok)throw Error(data.detail)
   note(job.entry+' · '+btn.textContent+' · '+data.ms+' ms including startup'+(data.error?' · Stopped':' · Finished'))
   out.textContent=[data.output,data.error].filter(Boolean).join('\n')||'No output'
   if(action==='optimize'&&!data.error)showComparison(job,data.output)
   if(action==='trace'&&data.frames?.length){
    frames=data.frames;step=0;el('labSteps').hidden=false;show()
   }
  }catch(e){note(e.message)}
  finally{verify.disabled=back.disabled=false;use.disabled=kind.selectedIndex<0;actions.forEach(b=>b.disabled=false)}
 }
})()
