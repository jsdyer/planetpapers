const $=id=>document.getElementById(id);
const size=$('size'),role=$('role'),params=new URLSearchParams(location.search);
const rows=[...document.querySelectorAll('tbody tr')];
for(const row of rows)size.add(new Option(row.cells[0].textContent,row.dataset.key));
const cases=new Map([
 ['clouds',['medium','McGill’s hot Jupiter program has 69.5 primary hours. Try the medium category and change who leads it. The grant is hypothetical.']],
 ['archive',['regular','Imagine reusing TRAPPIST-1 observations in a regular archive project. No new observing time is required.']],
 ['large',['large','Imagine a 150-hour program. It clears the large project threshold of 130 hours.']]
]);
const buttons=[...document.querySelectorAll('[data-example]')];
let example=params.get('example')??'clouds';
size.value=cases.get(example)?.[0]??'medium';
if(rows.some(r=>r.dataset.key===params.get('size')))size.value=params.get('size');
if(cases.get(example)?.[0]!==size.value)example='custom';
if(params.get('role')==='other')role.value='other';
const money=n=>'$'+n.toLocaleString('en-CA');
function render(){
 const row=rows[size.selectedIndex], lead=role.value==='lead';
 const max=Number(row.cells[1].textContent.replace(/[$,]/g,''));
 const amount=lead?max:35000;
 for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.example===example));
 $('story').textContent=cases.get(example)?.[1]??'Compare the two roles for this project category.';
 $('scope').textContent=(lead?'Category A':'Category B')+' · Maximum Canadian grant';
 $('amount').textContent=money(amount);
 $('duration').textContent='over up to '+(lead?row.cells[2].textContent:2)+' years';
 $('fill').style.width=amount/2500+'%';
 $('compare').textContent=(lead?'With Canadian co-investigators only, the limit falls to $35,000':'With a Canadian lead or co-lead, the limit rises to '+money(max))+'. The difference is '+money(max-35000)+'. The bar runs from $0 to $250,000.';
 const url=new URL(location.href);
 url.search=new URLSearchParams({example,size:size.value,role:role.value});
 url.hash='funding';
 $('share').href=url;
}
for(const button of buttons)button.onclick=()=>{example=button.dataset.example;size.value=cases.get(example)[0];render()};
size.onchange=()=>{example='custom';render()};
role.onchange=render;
render();
$('controls').hidden=false;
