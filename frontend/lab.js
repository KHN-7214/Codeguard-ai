(()=>{
 const el=id=>document.getElementById(id)
 const remote=!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
 let consent=false
 async function requestLab(url,options){
  if(remote){
   if(!consent&&!confirm('Send source files and the required input or question to hosted services? AI requests use Cloudflare. Consent lasts until you close Project Lab.'))throw Error('Cancelled.')
   consent=true
   const token=await window.cgToken()
   if(!token)throw Error('Sign in through Settings to access hosted tools.')
   options.headers.Authorization='Bearer '+token
  }
  return fetch(url,options)
 }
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
 const validName=n=>/^(?:[A-Za-z_]\w{0,48}\/){0,4}[A-Za-z_]\w{0,48}\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(n)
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
  const folder=current.slice(0,current.lastIndexOf('/')+1)
  const [base,ext]=current.slice(folder.length).split('.')
  let next
  for(let i=1;!next;i++){
   const tail='_copy'+(i===1?'':i)
   const candidate=folder+base.slice(0,49-tail.length)+tail+'.'+ext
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
 choice.add(new Option('Python · Challenges','challenge'))
 const topic=document.createElement('select')
 topic.setAttribute('aria-label','Topic')
 topic.add(new Option('All topics',''))
 for(const name of new Set(lessons.map(x=>x.topic)))topic.add(new Option(name,name))
 filters.append(topic)
 topic.onchange=populate
 const goals=[
 'Print the largest sum of a nonempty contiguous subarray. Input is one line of integers.',
 'Print YES if a word reads the same backwards ignoring case, otherwise NO.',
 'Read a sorted list of distinct integers and a target on the next line. Print the zero-based index or -1.',
 'Sort a line of integers in ascending order. Print them separated by spaces.',
 'Read two integers and print their nonnegative greatest common divisor.',
 'Read space-separated values. Build and reverse a linked list. Print the reversed values on one line.',
 'Print YES for balanced (), [] and {} or NO otherwise. Ignore other characters.',
 'Read names and minus signs separated by spaces. Each minus serves the oldest waiting name. Print one name per service or EMPTY.',
 'Read a complete binary tree in level order. Print its inorder traversal on one line.',
 'Read n m start goal, then m undirected edges. Vertices start at zero. Print the shortest hop count or -1.',
 'Read coin values, then a target on line two. Print the minimum number of coins with unlimited reuse or -1.',
 'Read two strings on separate lines. Print the length of their longest common subsequence.'
 ]
 const extra=[
 ['-1 4 -2 7 -9','9'],['Rotor','YES'],['-3 0 4 9\n9','3'],['8 0 -2 8','-2 0 8 8'],
 ['81 27','27'],['x 8 y','y 8 x'],['(x[y])','YES'],['- X - -','EMPTY\nX\nEMPTY'],
 ['a b c d','d b a c'],['4 4 0 3\n0 1\n1 2\n2 3\n0 3','1'],['2 5\n11','4'],['banana\nananas','5']
 ]
 let challenge=-1
 const progressKey='cg.practice.v1'
 let records=readList(progressKey).filter(r=>r&&Number.isInteger(r.id)&&lessons[r.id]&&Number.isInteger(r.attempts))
 const stats=document.createElement('details')
 stats.id='practiceStats'
 panel.after(stats)
 let localOnly=temporary
 function progress(){
  const heading=document.createElement('summary')
  const passed=records.filter(r=>r.best===4).length
  const attempts=records.reduce((n,r)=>n+r.attempts,0)
  const wins=records.reduce((n,r)=>n+r.wins,0)
  heading.style.cssText='cursor:pointer;margin-bottom:10px;color:var(--mint)'
  heading.textContent='Practice · '+passed+'/'+lessons.length+' solved · '+attempts+' submissions'
  const lines=lessons.map((item,id)=>{
   const r=records.find(row=>row.id===id)
   return (r?r.best+'/4 · '+r.attempts+' tries':'New')+' · '+item.title
  })
  const body=document.createElement('pre')
  body.textContent=(localOnly?'Session only':'Saved in this browser')+' · '+(attempts?Math.round(wins/attempts*100)+'% passed':'No submissions yet')+'\n\n'+lines.join('\n')
  stats.replaceChildren(heading,body)
 }
 function record(id,score){
  let r=records.find(item=>item.id===id)
  if(!r){r={id,attempts:0,best:0,wins:0};records.push(r)}
  r.attempts++
  r.best=Math.max(r.best,score)
  if(score===4)r.wins++
  try{saveSetting(progressKey,JSON.stringify(records))}catch{localOnly=true}
  progress()
 }
 progress()
 panel.insertBefore(filters,row)
 const description=document.createElement('p')
 panel.append(description)
 function describe(){
  const item=lessons[+kind.value]
  description.textContent=filters.hidden?'':kind.selectedIndex<0?'No matches. Clear search or change difficulty.':item.topic+' · '+item.level+' · '+item.title
 }
 function populate(){
  const advanced=['practice','challenge'].includes(choice.value)
  filters.hidden=!advanced
  kind.replaceChildren()
  if(advanced){
   lessons.forEach(({title,topic,level:d},i)=>{
    if((!topic.value||topic.value===lessons[i].topic)&&(level.value==='All levels'||level.value===d)&&(title+' '+topic).toLowerCase().includes(search.value.toLowerCase().trim()))kind.add(new Option(title,i))
   })
  }else samples.forEach(([title],i)=>kind.add(new Option(title,i)))
  describe()
  use.textContent=choice.value==='challenge'?'Start challenge':'Try example'
  use.disabled=kind.selectedIndex<0||back.disabled
 }
 choice.onchange=populate
 search.oninput=level.onchange=populate
 kind.onchange=describe
 panel.querySelector('summary').textContent='Templates, algorithms & challenges'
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
  pause();el('labSteps').hidden=true
  out.textContent=''
  try{
   const tests=challenge>=0?[...activeLesson.tests,extra[challenge]]:activeLesson.tests
   for(const [stdin,expected] of tests){
    note('Checking case '+(lines.length+1)+' of '+tests.length+'…')
    const res=await requestLab('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},body:JSON.stringify({...job,input:stdin})})
    const data=await res.json()
    if(!res.ok)throw Error(data.detail)
    const actual=data.output.trim().replace(/\r\n/g,'\n')
    const ok=!data.error&&actual===expected
    lines.push((ok?'PASS':'FAIL')+' · Case '+(lines.length+1)+'\nInput: '+stdin+'\nExpected: '+expected+'\nActual: '+(data.error||actual||'(empty)'))
    out.textContent=lines.join('\n\n')
   }
   const passed=lines.filter(s=>s.startsWith('PASS')).length
   if(challenge>=0)record(challenge,passed)
   note(passed+'/'+tests.length+' passed · '+job.entry+' at start of check')
  }catch(e){note(e.name==='AbortError'?'Response stopped.':e.message)}
  finally{activeChat=null;stopReply.hidden=true;dialog.removeAttribute('aria-busy');verify.disabled=back.disabled=false;use.disabled=kind.selectedIndex<0;actions.forEach(b=>b.disabled=false)}
 })
 let original=null,baseline=''
 const input=el('labInput'),question=el('labQuestion')
 function resetView(){
  forgetChat()
  positions.clear()
  current=''
  out.textContent=''
  pause();el('labSteps').hidden=true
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
  challenge=choice.value==='challenge'?i:-1
  activeLesson=challenge>=0||choice.value==='practice'?lessons[i]:null
  const l=activeLesson?'Python':choice.value
  const name=(l==='Java'?'Main':'main')+'.'+suffix[l]
  resetView()
  files={[name]:challenge>=0?'# '+activeLesson.title+'\n# Read standard input and print your answer.\n':activeLesson?activeLesson.code:templateCode(l,i)}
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
   verify.textContent=challenge>=0?'Submit · 4 cases':'Check 3 cases'
   if(challenge>=0){
    cases.replaceChildren(verify)
    preview.textContent=item.title+' · '+item.level+'\n'+goals[challenge]+'\nSample input\n'+item.tests[0][0]+'\nExpected output\n'+item.tests[0][1]
   }else cases.replaceChildren(...item.tests.map((_,k)=>action('case'+k,'Case '+(k+1),()=>loadCase(k))),verify)
   if(challenge<0)loadCase(0)
  }else preview.textContent=l+' · '+samples[i][0]+'\nSample input: '+(input.value||'None')+'\nExpected output:\n'+samples[i][2]
  note('Choose Run project to test this example.')
 })
 row.append(use)
 panel.after(back)
 populate()
 let timer
 function save(){
  if(window.cgRestoring)return
  clearTimeout(timer)
  if(original){state.textContent='Temporary example · Download to keep edits';return}
  if(!current)return
  try{
   sessionStorage.setItem(key,JSON.stringify({files,current,entry:entry.value,order:sort.value,input:el("labInput").value,question:el("labQuestion").value}))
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
   el("labInput").value=typeof p.input==="string"?p.input:""
   el("labQuestion").value=typeof p.question==="string"?p.question:""
   sort.value=["name","type"].includes(p.order)?p.order:"project"
   draw(names.includes(p.current)?p.current:names[0],p.entry)
   note('Recovered your project after refresh.')
   return true
  }catch{return false}
 }
 function validateProject(p){
  const names=Object.keys(p.files)
  if(!names.length||names.length>16||new TextEncoder().encode(JSON.stringify(p.files)).length>120000||names.some(n=>!validName(n)||typeof p.files[n]!=='string'))throw Error()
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
  try{validateProject({files:{...files,[name]:value}})}catch{return note('Project exceeds the supported size or file limit.')}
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
  if(target.value===language(entry.value))target.value=target.value==='Python'?'JavaScript':'Python'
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
 const archive=async(body,type)=>{
  const res=await fetch('/api/project-zip',{method:'POST',headers:{'Content-Type':type},body})
  if(!res.ok)throw Error((await res.json()).detail)
  return res
 }
 const zip=action('zipExport','Download ZIP',async()=>{
  try{
   const res=await archive(JSON.stringify({files,entry:entry.value}),'application/json')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(await res.blob());a.download='codeguard.zip';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }catch(e){note(e.message)}
 })
 el('labSave').after(zip)
 el('labLoad').accept='.json,.zip'
 const historyKey='cg.lab.history.v1'
 let versions=[]
 try{versions=JSON.parse(sessionStorage.getItem(historyKey)||'[]');if(!Array.isArray(versions))versions=[]}catch{}
 const savedVersions=document.createElement('select')
 savedVersions.setAttribute('aria-label','Project versions')
 function listVersions(){
  savedVersions.replaceChildren(new Option('Saved versions',''),...versions.map((v,i)=>new Option(v.label,String(i))))
 }
 listVersions()
 function checkpoint(){
  if(original){note('Download temporary examples instead.');return false}
  const v={label:current+' · '+new Date().toLocaleString(),files:{...files},entry:entry.value,current,input:el("labInput").value,question:el("labQuestion").value}
  const next=[v,...versions].slice(0,10)
  try{sessionStorage.setItem(historyKey,JSON.stringify(next))}
  catch{note('Storage full or unavailable. Download your project.');return false}
  versions=next;listVersions();note('Version saved for this browser tab.');return true
 }
 const restore=action('restoreVersion','Restore',()=>{
  const v=versions[savedVersions.value]
  if(!v||original)return note('Choose a version in your original project.')
  if(!confirm('Restore all files from this version? The current project will be saved first.'))return
  if(!checkpoint())return
  validateProject(v);resetView();files={...v.files};input.value=v.input||"";question.value=v.question||"";draw(v.current,v.entry);note('Version restored.')
 })
 const versionsRow=document.createElement('div')
 versionsRow.className='labRow'
 versionsRow.append(action('saveVersion','Save version',checkpoint),savedVersions,restore)
 tools.after(versionsRow)
 tools.append(action('labFolder','+ Folder / file',()=>{
  const name=prompt('Create a folder with its first file. Example: src/helper.py','src/helper.py')
  if(name&&name.includes('/'))add(name.trim(),'')
  else if(name)note('Separate folder and filename with /.')
 }),action('labMove','Move folder',()=>{
  if(!current.includes('/'))return note('Select a file inside a folder first.')
  const old=current.slice(0,current.lastIndexOf('/'))
  const next=prompt('Move all files in '+old+' to this folder. Leave empty for root.',old)
  if(next===null||next===old)return
  const move=n=>n.startsWith(old+'/')?(next?next+'/':'')+n.slice(old.length+1):n
  const pairs=Object.entries(files).map(([n,v])=>[move(n),v])
  if(pairs.some(([n])=>!validName(n))||new Set(pairs.map(([n])=>n)).size!==pairs.length)return note('Invalid or conflicting paths.')
  files=Object.fromEntries(pairs);positions.clear();draw(move(current),move(entry.value))
  note('Moved folder. Check imports and references.')
 }))
 el('labSave').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({files,entry:entry.value,input:el('labInput').value,question:el('labQuestion').value},null,2)],{type:'application/json'}))
  a.download='codeguard-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 el('labLoad').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>500000)throw Error()
   const p=file.name.toLowerCase().endsWith('.zip')?await (await archive(file,'application/zip')).json():JSON.parse(await file.text()),names=validateProject(p)
   if(!confirm('Replace the current Lab project with this saved copy?'))return
   if(original)return note('Return from the example before importing.')
   if(current&&!checkpoint())return
   resetView();files=p.files;input.value=typeof p.input==="string"?p.input:"";question.value=typeof p.question==="string"?p.question:"";draw(names[0],p.entry);note('Project loaded.')
  }catch{note('Could not read this project file.')}
 }
 const controls=el('labPrev').parentElement
 const seek=document.createElement('input'),changedVars=document.createElement('p')
 seek.type='range';seek.min='0';seek.style.width='100%';seek.setAttribute('aria-label','Replay step')
 seek.oninput=()=>{pause();step=Number(seek.value);show()}
 controls.after(seek,changedVars)
 const stops=document.createElement('input')
 stops.placeholder='Break lines: 3, 8'
 stops.setAttribute('aria-label','Breakpoint line numbers')
 stops.style.cssText='width:145px;padding:9px;border-radius:8px;color:var(--text);background:var(--bg);border:1px solid var(--line)'
 let replayTimer=null
 function pause(){
  clearInterval(replayTimer);replayTimer=null;play.textContent='Play'
 }
 const play=action('playTrace','Play',()=>{
  if(replayTimer)return pause()
  if(step===frames.length-1){step=0;show()}
  play.textContent='Pause'
  replayTimer=setInterval(()=>{
   if(step<frames.length-1){step++;show()}
   if(step===frames.length-1||stops.value.split(/[, ]+/).map(Number).includes(frames[step].line))pause()
  },700)
 })
 controls.append(play,stops,action('nextStop','Next break',()=>{
  pause()
  const lines=stops.value.split(/[, ]+/).map(Number)
  const dest=frames.findIndex((f,i)=>i>step&&lines.includes(f.line))
  step=dest<0?frames.length-1:dest
  show()
 }))
 dialog.addEventListener('close',()=>{consent=false;pause();forgetChat()})
 function hint(message){
  const rules=[
   [/ZeroDivisionError|division by zero/i,'The divisor is zero. Check it before dividing and handle zero explicitly.'],
   [/IndexError|out of bounds/i,'Check the index against the collection length. The last index is length minus one.'],
   [/NameError|is not defined|cannot find symbol/i,'Check spelling, imports and whether the name is defined in this scope.'],
   [/TypeError|invalid literal|ValueError/i,'Inspect the input and variable types. Convert and validate values before this operation.'],
   [/SyntaxError|unexpected token/i,'Check the reported line and the previous one for missing delimiters or punctuation.'],
   [/RecursionError|maximum call stack/i,'Check that each recursive call moves toward a reachable base case.'],
   [/EOFError/i,'Add enough lines to Program input for every input request.'],
   [/ModuleNotFoundError|cannot find module/i,'Check the file path and import name. The runner has no network access.']
  ]
  return rules.find(([pattern])=>pattern.test(message))?.[1]||''
 }
 function show(){
  const f=frames[step]
  drawFrame(f)
  seek.max=String(frames.length-1)
  seek.value=String(step)
  const old=frames[step-1]?.values||{},now=f.values||{}
  changedVars.textContent=step===0?'Start of trace':f.function!==frames[step-1].function?'Entered '+f.function:
   [...new Set([...Object.keys(old),...Object.keys(now)])].filter(k=>old[k]!==now[k]).map(k=>k+'  '+(old[k]??'–')+' → '+(now[k]??'–')).join('  ·  ')||'No variable changes'

  el('labPrev').disabled=!step
  el('labNext').disabled=step>=frames.length-1
  el('labFrame').textContent='Step '+(step+1)+' / '+frames.length+' · Before line '+f.line+' · '+f.function+'\n'+(traceSource[f.line-1]||'')+'\n\nCall stack · '+(f.stack||[f.function]).join(' → ')+'\n'+(f.memory||'')+'\n\nLocals\n'+JSON.stringify(f.values,null,2)
 }
 el('labPrev').onclick=()=>{pause();step--;show()}
 el('labNext').onclick=()=>{pause();step++;show()}
 const optimize=document.createElement('button')
 optimize.dataset.lab='optimize'
 optimize.textContent='Optimize with AI'
 dialog.querySelector('[data-lab=cost]').after(optimize)
 const assistant=document.createElement('details')
 assistant.id='labAssistant'
 assistant.innerHTML='<summary>Local AI assistant</summary><p>Use the question box above. Chat keeps the last three exchanges in this open Lab session. Review suggestions before running them.</p><div class="labRow"><button data-lab="chat">Ask AI</button><button id="chatClear">Clear chat</button><button data-lab="document">Document code</button><button data-lab="tests">Generate tests</button><button data-lab="review">Review project</button></div><div class="labRow"><label>Translate to <select id="labTarget"></select></label><button data-lab="translate">Translate</button></div><div id="labConversation"></div>'
 optimize.parentElement.after(assistant)
 if(remote){
  assistant.querySelector('summary').textContent='Cloud AI assistant'
  dialog.querySelectorAll('p').forEach(p=>{
   if(p.textContent.startsWith('Local Ollama'))p.textContent='Cloud AI requires sign-in. Review suggestions before using them.'
   if(p.textContent.startsWith('Docker runs'))p.textContent='Hosted runs require sign-in and a configured isolated runner.'
  })
 }
 const target=el('labTarget'),conversation=el('labConversation')
 for(const lang of Object.keys(suffix))target.add(new Option(lang,lang))
 conversation.setAttribute('role','log')
 conversation.setAttribute('aria-label','Project conversation')
 const prompts=document.createElement('div')
 prompts.className='chatPrompts'
 for(const [label,prompt] of [['Explain','Walk me through this project with a small example.'],['Find edge cases','Which boundary cases could break this code? Give inputs and expected outputs.'],['Give a hint','Give me one debugging hint without revealing the full solution.']]){
  prompts.append(action('prompt'+prompts.childElementCount,label,()=>{
   if(question.value.trim()&&!confirm('Replace your current question?'))return
   question.value=prompt
   question.focus()
  }))
 }
 assistant.querySelector('p').after(prompts)
 let thread=[],chatVersion=0,lastFailure=null
 const depth=document.createElement('label')
 depth.innerHTML='Explanation <select id="depthLevel"><option value="beginner">Beginner</option><option selected value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>'
 question.parentElement.before(depth)
 const showError=document.createElement('label')
 showError.innerHTML='<input type="checkbox"> Include last run error in Debug'
 showError.hidden=true
 question.parentElement.after(showError)
 const liveReply=document.createElement('div')
 liveReply.className='chatReply'
 liveReply.style.whiteSpace='pre-wrap'
 liveReply.hidden=true
 const stopReply=action('stopReply','Stop response',()=>activeChat?.abort())
 stopReply.hidden=true
 conversation.before(stopReply,liveReply)
 let activeChat=null
 async function streamAnswer(response){
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  let output='',buffer='',done=false
  const start=performance.now()
  liveReply.textContent='';liveReply.hidden=false
  try{
   while(true){
    const chunk=await reader.read()
    if(chunk.done)break
    buffer+=chunk.value
    const lines=buffer.split('\n')
    buffer=lines.pop()
    for(const line of lines){
     if(!line)continue
     const part=JSON.parse(line)
     if(part.error)throw Error(part.error)
     if(part.delta)output+=part.delta
     if(part.done){done=true;if(part.truncated)output+='\n[Answer limit reached]'}
    }
    liveReply.textContent=output
   }
   if(!done)throw Error('Incomplete answer. Please retry.')
   return {output,ms:Math.round(performance.now()-start)}
  }finally{liveReply.hidden=true;liveReply.textContent='';reader.releaseLock()}
 }
 function forgetChat(){
  activeChat?.abort()
  chatVersion++
  thread=[]
  conversation.replaceChildren()
 }
 el('chatClear').onclick=forgetChat
 function appendChat(job,text){
  thread.push({question:job.question.slice(0,300),answer:text.slice(0,600)})
  thread=thread.slice(-3)
  const turn=document.createElement('div')
  turn.className='chatTurn'
  const user=document.createElement('div')
  user.textContent=job.question
  const reply=document.createElement('div')
  user.className='chatQuestion'
  reply.className='chatReply'
  const heading=document.createElement('strong')
  heading.textContent='CodeGuard AI'
  reply.append(heading)
  const addText=value=>{
   if(!value.trim())return
   const prose=document.createElement('div')
   prose.textContent=value.trim()
   reply.append(prose)
  }
  let cursor=0
  for(const block of text.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/gm)){
   addText(text.slice(cursor,block.index))
   const snippet=document.createElement('pre')
   snippet.textContent=block[1]
   const copy=document.createElement('button')
   copy.textContent='Copy code'
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(block[1]);copy.textContent='Copied'}
    catch{copy.textContent='Select code to copy'}
    setTimeout(()=>copy.textContent='Copy code',1800)
   }
   reply.append(copy,snippet)
   cursor=block.index+block[0].length
  }
  addText(text.slice(cursor))
  turn.append(user,reply)
  conversation.append(turn)
  turn.scrollIntoView({block:"nearest"})
  if(conversation.childElementCount>3)conversation.firstChild.remove()
 }
 const useGenerated=action('useGenerated','Add as a new file',()=>{})
 useGenerated.hidden=true
 const attachment=action('aiDownload','Save generated code',()=>{})
 attachment.hidden=true
 out.after(attachment,useGenerated)
 function generatedFile(job,data){
  const match=data.output.match(/^```[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/m)
  if(!match||data.error||data.output.includes('[Answer limit reached]'))return
  const ext=suffix[job.action==='translate'?job.target:job.language]
  const tag=match[0].split('\n')[0].slice(3).trim().toLowerCase()
  const expected=job.action==='translate'?job.target:job.language
  if(![ext,expected.toLowerCase(),...(expected==='C#'?['csharp']:[])].includes(tag)){
   note('Review the code label. It does not match '+expected+'.');return
  }
  useGenerated.hidden=false
  useGenerated.onclick=()=>{
   if(JSON.stringify(files)!==JSON.stringify(job.files))return note('Generate again for the changed project.')
   const name=prompt('Review generated code before running it. Save as',job.action+'_example.'+ext)
   if(name&&name.endsWith('.'+ext))add(name,match[1])
   else if(name)note('Use the matching extension .'+ext)
  }
  attachment.hidden=false
  attachment.onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([match[1]],{type:'text/plain'}))
   a.download=job.action+'_'+job.entry.split('/').pop().split('.')[0]+'.'+ext
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
 }
 const timeline=document.createElement('div')
 timeline.id='traceGraph'
 el('labFrame').before(timeline)
 function drawFrame(frame){
  timeline.replaceChildren()
  const vars=Object.entries(frame.values||{}).filter(([,v])=>String(v).trim()&&Number.isFinite(Number(v))).slice(0,8)
  const max=Math.max(1,...vars.map(([,v])=>Math.abs(Number(v))))
  for(const [name,value] of vars){
   const bar=document.createElement('div'),track=document.createElement('div'),fill=document.createElement('div')
   bar.className='traceBar'
   fill.style.width=(100*Math.abs(Number(value))/max)+'%'
   fill.style.background=Number(value)<0?'var(--yellow)':'var(--mint)'
   track.append(fill)
   bar.append(name,track,String(value))
   timeline.append(bar)
  }
  const path=document.createElement('div')
  path.className='executionPath'
  path.setAttribute('aria-label','Recorded source lines')
  frames.slice(Math.max(0,step-4),step+5).forEach((item,i)=>{
   const number=Math.max(0,step-4)+i
   const btn=action('frame'+number,'L'+item.line,()=>{pause();step=number;show()})
   if(number===step)btn.setAttribute('aria-current','step')
   path.append(btn)
  })
  timeline.prepend(path)
 }
 const metrics=document.createElement('div')
 metrics.id='runMetrics'
 out.before(metrics)
 const measurements=r=>r.programMs==null?r.ms+' ms overall':r.programMs+' ms program · '+(r.peakKiB/1024).toFixed(1)+' MiB peak child RSS (includes build)'
 const comparison=document.createElement('div')
 out.before(comparison)
 function clearComparison(){metrics.textContent='';useGenerated.hidden=attachment.hidden=true;comparison.replaceChildren();pause();el('labSteps').hidden=true}
 function showComparison(job,answer){
  const blocks=[...answer.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/gm)]
  if(blocks.length!==1||!blocks[0][1].trim()||answer.includes('[Answer limit reached]')){
   note('Review the response below. Comparison needs one complete code block.')
   return
  }
  const tag=blocks[0][0].split('\n')[0].slice(3).trim().toLowerCase()
  const aliases={Python:['python3'],JavaScript:['node','nodejs'],'C#':['csharp'],'C++':['cxx'],Go:['golang']}
  if(![job.language.toLowerCase(),suffix[job.language],...(aliases[job.language]||[])].includes(tag)){
   note('Review the text below. A matching '+job.language+' code label is required to compare or apply.')
   return
  }
  const same=()=>entry.value===job.entry&&JSON.stringify(files)===JSON.stringify(job.files)
  if(!same()){note('Project changed. Request a fresh suggestion.');return}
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
   if(!same()){clearComparison();note('Project changed. Request a fresh suggestion.');return}
   const stdin=input.value
   const run=async text=>{
    const res=await requestLab('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},
     body:JSON.stringify({...job,action:'run',question:'',input:stdin,files:{...job.files,[job.entry]:text}})})
    const data=await res.json()
    if(!res.ok)throw Error(data.detail)
    return data
   }
   apply.disabled=test.disabled=use.disabled=back.disabled=verify.disabled=true
   actions.forEach(b=>b.disabled=true)
   try{
    result.textContent='Running original…'
    const a=await run(before)
    result.textContent='Running suggestion…'
    const b=await run(after)
    const label=a.error||b.error?'Execution failed':[a,b].some(x=>x.output.includes('[Output truncated]'))?'Incomplete output':a.output===b.output?'Outputs match for this input only':'Outputs differ'
    result.textContent=[label,'Input\n'+(stdin||'(empty)'),...[a,b].map((r,i)=>(i?'Suggested':'Original')+' · '+measurements(r)+'\n'+(r.output||'(empty)')+(r.error?'\n'+r.error:''))].join('\n\n')
   }catch(e){result.textContent=e.message}
   finally{
    apply.disabled=test.disabled=back.disabled=verify.disabled=false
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
  const apply=action('applySuggestion','Apply suggestion',()=>{
   if(!same()){clearComparison();note('Project changed. Request a fresh suggestion.');return}
   if(!confirm('Replace '+job.entry+' with the reviewed suggestion? Run your tests afterwards.'))return
   files[job.entry]=after
   select(job.entry)
   clearComparison()
   const undo=action('undoSuggestion','Undo suggestion',()=>{
    if(files[job.entry]!==after)return
    files[job.entry]=before
    select(job.entry)
    clearComparison()
    note('Original file restored.')
   })
   comparison.append(undo)
   note('Suggestion applied. Test it before saving. Undo is available until the next edit or action.')
  })
  comparison.replaceChildren(pair,test,apply,download,result)
 }
 const alternative=document.createElement('button')
 alternative.dataset.lab='alternatives'
 alternative.textContent='Compare approaches'
 dialog.querySelector('[data-lab=solve]').after(alternative)
 const actions=dialog.querySelectorAll('[data-lab]')
 for(const btn of actions)btn.onclick=async()=>{
  if(!entry.value)return note('Add a runnable file and choose it as the entry point.')
  clearComparison()
  const action=btn.dataset.lab
  const job={action,language:language(entry.value),files:{...files},entry:entry.value,input:el('labInput').value,question:el('labQuestion').value}
  const version=chatVersion
  job.level=el('depthLevel').value
  if(action==='debug'&&lastFailure&&showError.querySelector('input').checked){
   if(lastFailure.key!==JSON.stringify([job.entry,job.files,job.input]))return note('The project or input changed. Run again or uncheck the error option.')
   job.diagnostic=lastFailure.text
  }
  if(action==='chat'){job.history=thread.slice();if(!question.value.trim())return note('Type your question above first.')}
  if(action==='translate')job.target=target.value
  if(action==='chat'&&!remote){
   activeChat=new AbortController()
   job.stream=true
   stopReply.hidden=false
  }
  traceSource=files[entry.value].split('\n')
  pause();el('labSteps').hidden=true
  out.textContent=''
  dialog.setAttribute('aria-busy','true')
  note('Processing '+entry.value+'…')
  verify.disabled=use.disabled=back.disabled=true
  actions.forEach(b=>b.disabled=true)
  try{
   const res=await requestLab('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},body:JSON.stringify(job),signal:activeChat?.signal})
   const data=res.headers.get('content-type')?.includes('application/x-ndjson')?await streamAnswer(res):await res.json()
   if(action==='run'){
    lastFailure=data.error?{key:JSON.stringify([job.entry,job.files,job.input]),text:(data.output+' '+data.error).slice(-900)}:null
    showError.hidden=!lastFailure
    showError.querySelector('input').checked=false
   }
   if(!res.ok)throw Error(data.detail)
   note(job.entry+' · '+btn.textContent+' · '+data.ms+' ms including startup'+(data.error?' · Stopped':' · Finished'))
   out.textContent=[data.output,data.error,data.error&&hint(data.output+' '+data.error)].filter(Boolean).join('\n')||'No output'
   if(action==='chat'&&version!==chatVersion){out.textContent='';note('Conversation cleared.');return}
   if(action==='chat'&&!data.error){appendChat(job,data.output);out.textContent='';if(question.value===job.question)question.value=''}
   if(['translate','tests','document','solve','alternatives'].includes(action))generatedFile(job,data)
   if(action==='run'&&!data.error)metrics.textContent=measurements(data)
   if(['debug','optimize'].includes(action)&&!data.error)showComparison(job,data.output)
   if(action==='trace'&&data.frames?.length){
    frames=data.frames;step=0;el('labSteps').hidden=false;show()
   }
  }catch(e){note(e.name==='AbortError'?'Response stopped.':e.message)}
  finally{activeChat=null;stopReply.hidden=true;dialog.removeAttribute('aria-busy');verify.disabled=back.disabled=false;use.disabled=kind.selectedIndex<0;actions.forEach(b=>b.disabled=false)}
 }


 // Check a whole project against independently supplied expected outputs.
 const projectQuality=document.createElement('details')
 projectQuality.id='projectQuality'
 projectQuality.innerHTML='<summary>Project verification & security review</summary><p>Local Docker checks the selected entry and its supplied files. Static review flags possible issues; it cannot prove security. For AI edits, supply the failure in the question box and independently reviewed tests.</p><textarea id="projectCases" rows="5" aria-label="Project test cases JSON" placeholder=\'[{"input":"2 3","expected":"5"}]\'></textarea><div class="labRow" id="projectQualityActions"></div><p id="projectQualityStatus" role="status"></p><pre id="projectQualityResult"></pre>'
 assistant.after(projectQuality)
 const pqCases=el('projectCases'),pqStatus=el('projectQualityStatus'),pqResult=el('projectQualityResult'),pqActions=el('projectQualityActions')
 let candidate=null,undoProject=null,pqBusy=false
 const capture=()=>{
  if(!entry.value)throw Error('Select a runnable entry file.')
  return {entry:entry.value,language:language(entry.value),files:{...files},input:input.value,question:question.value}
 }
 const pqKey=()=>JSON.stringify([files,entry.value,pqCases.value,input.value,question.value])
 const pqNote=text=>{pqStatus.textContent=text}
 const canApply=()=>candidate&&candidate.key===pqKey()
 function syncProjectActions(){
  applyProject.disabled=pqBusy||!canApply()
  undoPatch.disabled=pqBusy||!undoProject||JSON.stringify(files)!==JSON.stringify(undoProject.after)
 }
 function clearCandidate(){candidate=null;syncProjectActions()}
 async function pqWork(fn){
  if(pqBusy)return
  pqBusy=true;clearCandidate()
  for(const b of pqActions.querySelectorAll('button'))b.disabled=true
  try{await fn()}
  catch(error){pqNote(error.message)}
  finally{pqBusy=false;for(const b of pqActions.querySelectorAll('button'))b.disabled=false;syncProjectActions()}
 }
 function pqResultText(data){return [data.output,data.error].filter(Boolean).join('\n')||'No diagnostics.'}
 const importCases=action('copyWorkspaceCases','Copy workspace cases',()=>{
  if(pqBusy)return
  pqCases.value=el('customCases').value;clearCandidate();pqNote('Review expected outputs before running.')
 })
 const buildProject=action('checkProjectBuild','Check project build',()=>pqWork(async()=>{
  const job=capture(),key=pqKey()
  pqNote('Checking project without executing it…')
  const data=await window.cgQuality.request(job,'check',{input:''})
  if(key!==pqKey())throw Error('Project changed. Check again.')
  if(data.checked!==true)throw Error('Rebuild the local Docker image.')
  pqResult.textContent=pqResultText(data)
  pqNote(data.error?'Build failed':'Build check passed. Program was not executed.')
 }))
 const audit=action('auditProject','Audit project',()=>pqWork(async()=>{
  const job=capture(),key=pqKey()
  const data=await window.cgQuality.request(job,'audit',{input:''})
  if(key!==pqKey())throw Error('Project changed. Review again.')
  pqResult.textContent=pqResultText(data)
  pqNote('Static review complete. Use build and test cases to confirm behavior.')
 }))
 const testProject=action('testProjectCases','Run project cases',()=>pqWork(async()=>{
  const job=capture(),key=pqKey(),list=window.cgQuality.parseCases(pqCases.value)
  pqResult.textContent='';pqNote('Running project cases…')
  const results=await window.cgQuality.runCases(job,list,{current:()=>key===pqKey(),onCase:(r,all)=>{pqResult.textContent=window.cgQuality.report(all)}})
  pqNote(results.filter(r=>r.pass).length+'/'+results.length+' passed for this project snapshot.')
 }))
 function editProject(job,edits){
  if(!Array.isArray(edits)||!edits.length||edits.length>8)throw Error('Expected 1–8 exact edits.')
  const grouped=new Map()
  for(const e of edits){
   if(!e||!Object.hasOwn(job.files,e.file)||typeof e.before!=='string'||typeof e.after!=='string'||!e.before.trim()||!e.after.trim()||e.before===e.after||e.after.includes('...')||e.after.split('\n').length>6||e.after.length>e.before.length+500)throw Error('Invalid project edit.')
   const lines=job.files[e.file].split('\n'),n=lines.indexOf(e.before)
   const group=grouped.get(e.file)||new Map()
   if(n<0||n!==lines.lastIndexOf(e.before)||group.has(n))throw Error('Ambiguous original line.')
   group.set(n,e.after);grouped.set(e.file,group)
  }
  const revised={...job.files}
  for(const [file,group] of grouped)revised[file]=job.files[file].split('\n').map((line,n)=>group.get(n)??line).join('\n')
  return revised
 }
 const patchProject=action('verifyProjectPatch','Suggest & verify project repair',()=>pqWork(async()=>{
  const job=capture(),key=pqKey()
  if(!job.question.trim())throw Error('Describe the failure and intended behavior in the question box.')
  const list=window.cgQuality.parseCases(pqCases.value)
  pqNote('Asking local Ollama for minimal edits…');pqResult.textContent=''
  const answer=await window.cgQuality.request(job,'project_patch')
  if(answer.error)throw Error(answer.error)
  if(key!==pqKey())throw Error('Project changed. Request again.')
  const revised=editProject(job,answer.edits)
  const diff=answer.edits.map(e=>e.file+'\n- '+e.before+'\n+ '+e.after).join('\n\n')
  pqResult.textContent=diff
  pqNote('Checking proposed project build…')
  const checked=await window.cgQuality.request({...job,files:revised},'check',{input:''})
  if(key!==pqKey())throw Error('Project changed. Request again.')
  if(checked.checked!==true||checked.error){pqResult.textContent=diff+'\n\n'+pqResultText(checked);throw Error('Proposed project build not verified. Original kept.')}
  pqNote('Running proposed project cases…')
  const results=await window.cgQuality.runCases({...job,files:revised},list,{current:()=>key===pqKey(),onCase:(r,all)=>{pqResult.textContent=diff+'\n\n'+window.cgQuality.report(all)}})
  if(results.some(r=>!r.pass))throw Error('At least one case failed. Original files kept.')
  candidate={key,before:job.files,after:revised,entry:job.entry}
  pqNote('Build and '+results.length+' supplied cases passed. Review the changes, then apply if intended.')
 }))
 const applyProject=action('applyProjectPatch','Apply verified edits',()=>{
  if(!canApply()){clearCandidate();return pqNote('Project changed. Verify again.')}
  const patch=candidate
  files={...patch.after};undoProject=patch;candidate=null
  draw(Object.hasOwn(files,current)?current:patch.entry,patch.entry)
  syncProjectActions();pqNote('Verified edits applied. Undo restores the previous files until another edit is made.')
 })
 const undoPatch=action('undoProjectPatch','Undo project edits',()=>{
  if(!undoProject||JSON.stringify(files)!==JSON.stringify(undoProject.after))return pqNote('Project changed. Undo is unavailable.')
  const saved=undoProject;undoProject=null;files={...saved.before};draw(saved.entry,saved.entry);syncProjectActions();pqNote('Original project restored.')
 })
 pqActions.append(importCases,buildProject,audit,testProject,patchProject,applyProject,undoPatch)
 for(const field of [source,entry,pqCases,input,question])field.addEventListener('input',()=>{candidate=null;syncProjectActions()})
 syncProjectActions()
 // Project Lab layout. Move the existing controls to keep their state and keyboard bindings.
 const studioGrid=dialog.querySelector('.labGrid')
 const [workbench,side]=studioGrid.children
 workbench.classList.add('workbench')
 side.classList.add('assistantRail')
 const explorer=document.createElement('aside')
 explorer.className='projectRail'
 explorer.innerHTML='<h3>Project files</h3><input type="search" placeholder="Filter files…" aria-label="Filter project files"><div class="projectTree"></div><details><summary>Manage files</summary></details><details><summary>Versions</summary></details>'
 const tree=explorer.querySelector('.projectTree'),filterFiles=explorer.querySelector('input')
 const manage=explorer.querySelector('details')
 explorer.insertBefore(picker.parentElement,manage)
 manage.append(tools)
 explorer.querySelector('details:last-child').append(versionsRow)
 explorer.append(panel,stats)
 const importer=document.createElement('details')
 importer.innerHTML='<summary>Import from GitHub</summary><p>Public repositories only. Choose up to 16 supported files. GitHub receives the request from your browser.</p><input type="text" aria-label="Repository" placeholder="owner/repository"><button type="button">List files</button><div class="repoFiles"></div><button type="button" hidden>Import selected</button><p role="status"></p>'
 explorer.insertBefore(importer,panel)
 const repoInput=importer.querySelector('input'),[loadRepo,importSelected]=importer.querySelectorAll('button'),repoList=importer.querySelector('.repoFiles'),noticeRepo=importer.querySelector('[role=status]')
 async function github(url){
  const response=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(!response.ok)throw Error('GitHub returned '+response.status+'. Check the repository and API usage limit.')
  const reader=response.body.getReader(),chunks=[]
  let length=0
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   length+=value.length
   if(length>3000000){await reader.cancel();throw Error('Repository listing too large. Use a smaller project.')}
   chunks.push(value)
  }
  return JSON.parse(await new Blob(chunks).text())
 }
 loadRepo.onclick=async()=>{
  const repo=repoInput.value.trim().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,'')
  if(!/^[\w-]+\/[\w.-]+$/.test(repo)||['.','..'].includes(repo.split('/')[1]))return noticeRepo.textContent='Enter owner/repository.'
  repoList.replaceChildren();importSelected.hidden=true
  const base='https://api.github.com/repos/'+repo+'/git/'
  loadRepo.disabled=true;noticeRepo.textContent='Reading project…'
  try{
   const data=await github(base+'trees/HEAD?recursive=1')
   const choices=data.tree.filter(x=>x.type==='blob'&&x.mode!=='120000'&&validName(x.path)&&x.size<=128000&&/^[a-f0-9]{40}$/.test(x.sha)).slice(0,250)
   for(const item of choices){
    const label=document.createElement('label'),check=document.createElement('input')
    check.type='checkbox';label.append(check,' '+item.path);repoList.append(label)
   }
   noticeRepo.textContent=choices.length+' eligible files shown (up to 250).'
   importSelected.hidden=!choices.length
   importSelected.onclick=async()=>{
    const chosen=choices.filter((_,i)=>repoList.children[i].firstChild.checked)
    if(!chosen.length||chosen.length>16||chosen.reduce((n,x)=>n+x.size,0)>128000)return noticeRepo.textContent='Select 1–16 files totaling at most 128 KB.'
    const entryFile=chosen.find(x=>language(x.path))
    if(!entryFile)return noticeRepo.textContent='Choose a runnable file.'
    if(original)return noticeRepo.textContent='Return from the example before importing.'
    importSelected.disabled=loadRepo.disabled=true
    try{
     const next={}
     for(const item of chosen){
      const blob=await github(base+'blobs/'+item.sha)
      if(blob.encoding!=='base64'||blob.size!==item.size)throw Error('Unsupported file.')
      next[item.path]=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(blob.content),c=>c.charCodeAt(0)))
     }
     validateProject({files:next})
     if(original||!confirm('Replace this project with '+chosen.length+' files from '+repo+'? Review the files before running.'))return
     if(current&&!checkpoint())return
     resetView();files=next;draw(entryFile.path,entryFile.path)
     noticeRepo.textContent='Imported. Review the code before running.'
    }catch(e){noticeRepo.textContent=e.message}
    finally{importSelected.disabled=loadRepo.disabled=false}
   }
  }catch(e){noticeRepo.textContent=e.message}
  finally{loadRepo.disabled=false}
 }

 studioGrid.prepend(explorer)
 function refreshTree(){
  const query=filterFiles.value.toLowerCase()
  tree.replaceChildren()
  const groups=new Map([['',tree]])
  for(const tab of strip.children){
   const name=tab.textContent
   if(!name.toLowerCase().includes(query))continue
   const parts=name.split('/'),base=parts.pop()
   let path='',parent=tree
   for(const dir of parts){
    path+=dir+'/'
    if(!groups.has(path)){
     const branch=document.createElement('details'),heading=document.createElement('summary')
     heading.textContent=dir
     branch.open=true
     branch.append(heading);parent.append(branch);groups.set(path,branch)
    }
    parent=groups.get(path)
   }
   const file=document.createElement('button')
   file.textContent=base;file.title=name
   file.dataset.ext=name.split('.').pop()
   file.setAttribute('aria-pressed',String(name===current))
   file.onclick=()=>tab.click()
   parent.append(file)
  }
  if(!tree.children.length)tree.textContent='No files match'
 }
 new MutationObserver(refreshTree).observe(strip,{childList:true,attributes:true,subtree:true,attributeFilter:['aria-pressed']})
 filterFiles.oninput=refreshTree
 const runRow=entry.parentElement.parentElement
 const topBar=dialog.querySelector('.labRow')
 topBar.classList.add('labTop')
 topBar.insertBefore(dialog.querySelector('[data-lab=run]'),el('labClose'))
 strip.before(runRow)
 const consoleBar=document.createElement('div')
 consoleBar.className='labRow consoleBar'
 consoleBar.innerHTML='<strong>Console</strong><button id="wrapOutput" aria-pressed="true">Wrap</button><button id="clearResult">Clear</button>'
 workbench.append(consoleBar,status,out)
 el('wrapOutput').onclick=e=>{
  const wrap=e.currentTarget.getAttribute('aria-pressed')!=='true'
  e.currentTarget.setAttribute('aria-pressed',String(wrap))
  out.style.whiteSpace=wrap?'pre-wrap':'pre'
 }
 el('clearResult').onclick=()=>{out.textContent='';note('Output cleared')}
 out.setAttribute('aria-live','polite')
 const chair=document.createElement('div')
 chair.className='labRow railWidth'
 chair.innerHTML='<label>Editor width <input type="range" min="41" max="64" value="52" aria-label="Project editor width"></label>'
 chair.querySelector('input').oninput=e=>studioGrid.style.setProperty('--editorWidth',e.target.value+'%')
 explorer.append(chair)
 const title=document.createElement('h3')
 title.textContent='AI & debugging'
 side.prepend(title)
 const mobileNav=document.createElement('div')
 mobileNav.className='labRow mobileLab'
 for(const [label,node] of [['Files',explorer],['Editor',workbench],['Console',consoleBar],['Assistant',side]]){
  const jump=document.createElement('button')
  jump.textContent=label
  jump.onclick=()=>node.scrollIntoView({block:'start'})
  mobileNav.append(jump)
 }
 studioGrid.before(mobileNav)
 {
 // Project-wide literal search. Preview is tied to the exact project revision.
 const search=document.createElement('details')
 search.innerHTML='<summary>Search & replace in project</summary><label>Find<input id="projectFind" type="text" maxlength="200"></label><label>Replace with<input id="projectReplace" type="text" maxlength="200"></label><div class="labRow"></div><pre id="projectMatches" role="status"></pre>'
 explorer.insertBefore(search,importer)
 const matches=el('projectMatches'),find=el('projectFind'),replace=el('projectReplace')
 let preview=null
 const applySearch=action('replaceProjectMatches','Replace matches',()=>{
  if(!preview||preview.key!==JSON.stringify([files,find.value,replace.value]))return matches.textContent='Project or search changed. Preview again.'
  if(!confirm('Replace '+preview.count+' literal matches across the project? A recovery version will be saved.'))return
  try{validateProject({files:preview.next});if(!checkpoint())return;files=preview.next;draw(current,entry.value);matches.textContent='Replaced '+preview.count+' matches. Restore from Versions to undo.';preview=null;applySearch.disabled=true}catch{matches.textContent='Replacement would exceed project limits.'}
 })
 applySearch.disabled=true
 search.querySelector('.labRow').append(action('previewProjectMatches','Preview matches',()=>{
  preview=null;applySearch.disabled=true
  if(!find.value)return matches.textContent='Enter the exact text to find.'
  const next={},rows=[];let count=0
  for(const [name,value] of Object.entries(files)){
   const parts=value.split(find.value),n=parts.length-1
   next[name]=parts.join(replace.value)
   if(n){count+=n;rows.push(name+': '+n+' matches')}
  }
  matches.textContent=rows.join('\n')||'No matches.'
  if(count){preview={key:JSON.stringify([files,find.value,replace.value]),next,count};applySearch.disabled=false}
 }),applySearch)
 for(const field of [find,replace,source])field.addEventListener('input',()=>{preview=null;applySearch.disabled=true})
 const dataTools=document.createElement('details')
 dataTools.innerHTML='<summary>Input files & version export</summary><p>Upload a text, CSV, TSV or JSON data file. CSV and TSV are stored as .txt for sandbox compatibility. Select a file to use as stdin.</p><input type="file" id="projectDataFile" accept=".txt,.csv,.tsv,.json" aria-label="Import project data"><div class="labRow"></div><p>To export to GitHub, download ZIP, extract into your own repository, then review and commit in GitHub Desktop. No automatic push or credentials.</p>'
 explorer.insertBefore(dataTools,importer)
 dataTools.querySelector('.labRow').append(action('dataAsStdin','Selected file → input',()=>{
  if(!/\.(txt|json)$/.test(current))return note('Select a TXT or JSON data file.')
  input.value=files[current];input.dispatchEvent(new Event('input'));note('Input loaded from '+current)
 }),action('inputAsData','Save input as file',()=>{
  const name=prompt('Data filename','input.txt')?.trim()
  if(name&&/\.(txt|json)$/.test(name))add(name,input.value)
  else if(name)note('Use .txt or .json.')
 }))
 el('projectDataFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  const before=snapshot()
  try{
   if(file.size>64000)throw Error('Choose a data file under 64 KB.')
   const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
   if(before!==snapshot())throw Error('Project changed. Import again.')
   const name=file.name.replace(/\.(csv|tsv)$/i,'.txt')
   if(Object.hasOwn(files,name)||!validName(name)||!/[.](txt|json)$/.test(name))throw Error('Rename the data file to a unique simple .txt or .json filename.')
   validateProject({files:{...files,[name]:value}});add(name,value)
  }catch(e){note(e.message||'Cannot import data file.')}
 }
 for(const field of [input,question])field.addEventListener('input',save)
 const benchmark=document.createElement('details')
 benchmark.innerHTML='<summary>Execution benchmark</summary><p>Repeat the selected entry with the current input. Measures Docker startup/build and optional program time; fixed safety limits still apply.</p><label>Runs <select id="benchmarkRuns"><option>1</option><option selected>2</option><option>3</option></select></label><div class="labRow"></div><pre id="benchmarkResult" role="status"></pre>'
 projectQuality.after(benchmark)
 const result=el('benchmarkResult')
 const bench=action('benchmarkProject','Run benchmark',async()=>{
  if(pqBusy||bench.disabled)return
  bench.disabled=true
  try{
   const job=capture(),key=pqKey(),count=Number(el('benchmarkRuns').value),times=[],program=[]
   if(![1,2,3].includes(count))throw Error('Choose 1–3 runs.')
   let previous=null
   for(let i=0;i<count;i++){
    result.textContent='Running '+(i+1)+' / '+count+'…'
    const r=await window.cgQuality.request(job,'run')
    if(key!==pqKey())throw Error('Project or input changed. Run again.')
    if(r.error||String(r.output).includes('[Output truncated]'))throw Error(r.error||'Output truncated.')
    if(!Number.isFinite(r.ms))throw Error('No timing returned.')
    if(previous!==null&&previous!==r.output)throw Error('Outputs differed between runs. Benchmark incomplete.')
    previous=r.output;times.push(r.ms);if(Number.isFinite(r.programMs))program.push(r.programMs)
   }
   const median=values=>{const v=[...values].sort((a,b)=>a-b),i=Math.floor(v.length/2);return v.length%2?v[i]:(v[i-1]+v[i])/2}
   result.textContent='Completed '+count+' runs · identical output\nOverall ms: '+times.join(', ')+'\nMedian: '+median(times)+' ms'+(program.length===times.length?'\nProgram median: '+median(program)+' ms':'')
  }catch(e){result.textContent='Benchmark stopped: '+e.message}
  finally{bench.disabled=false}
 })
 benchmark.querySelector('.labRow').append(bench)
 }
})()
