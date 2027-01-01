import {choices,eligible} from '../scene/hand.js'
import {surfaces} from '../worktop.js'
import {icon,esc} from './shared.js'
import './collection.css'

const shelf={rack:'Optical bench',desk:'Review desk',ppe:'Wall shelf',bottles:'Storage',glass:'Glassware'}
const sections=[
 ['In the room',['rack','desk','ppe']],
 ['Bottles',['bottles']],
 ['Glassware',['glass']]
]

export function portableSelection(w,id,group,product){
  const list=eligible(w,id,group,product)
  if(!list.length)return
  if(list.some(o=>o.node===group))return list[0]
  if(product)return list.find(o=>o.key===product)
}

export function collection(w,explanation=''){
  const all=choices(w).all
  const onTop=w.worktops.items
  const atRest=all.filter(o=>!w.worktops.find(o.code))
  const render=(name,set)=>{
    if(!set.length)return ''
    return `<section><h4>${name} <span>${set.reduce((n,list)=>n+list.length,0)}</span></h4>
      ${set.map(list=>{
        const item=list[0],active=w.worktops.find(item.code)
        const where=active?surfaces[active.side].name+' worktop':shelf[item.id]
        const brand=item.record.maker
        const title=item.key==='rush'?'Protective glasses':item.name
        const options=list.map((o,i)=>`<option value="${o.code}">${i+1} of ${list.length}</option>`).join('')
        return `<div class="pr-row">
          <div class="pr-product"><b>${esc(title)}</b>
          <small>${esc(brand)} · ${where}</small></div>
          ${list.length>1?`<select aria-label="Copy of ${esc(title)}">${options}</select>`:''}
          <div class="pr-commands">
            <button type="button" class="secondary" data-prop="hold" data-do="hold-${item.code}" title="Hold ${esc(title)}" aria-label="Hold ${esc(title)}">${icon('Hand',16)} Hold</button>
            <button type="button" class="secondary" data-prop="arrange" data-do="arrange-${item.code}" title="${active?'Arrange':'Place'} on a worktop" aria-label="Arrange ${esc(title)} on a worktop">${icon('PackageOpen',16)}</button>
          </div>
        </div>`
      }).join('')}
    </section>`
  }
  const browse=sections.map(([name,ids])=>{
    const groups=new Map()
    for(const o of atRest){
      if(!ids.includes(o.id))continue
      const key=o.id+'/'+o.key+'/'+o.size
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(o)
    }
    const sorted=Array.from(groups.values()).sort(([a],[b])=>ids.indexOf(a.id)-ids.indexOf(b.id)||
      a.label.localeCompare(b.label)||parseInt(a.size)-parseInt(b.size))
    return render(name,sorted)
  }).join('')
  return `<div class="pr-collection">
    <p>${explanation?esc(explanation)+' ':''}Hold a dry object to turn it in front of you, or choose ${icon('PackageOpen',15)} to place it on a bench. Every copy has its own spot in the room.</p>
    ${render('On the benches',onTop.map(o=>[o.item]))}
    ${browse}
  </div>`
}

export function chooseCopy(select){
  const row=select.closest('.pr-row')
  if(!row)return
  for(const button of row.querySelectorAll('[data-prop]'))button.dataset.do=button.dataset.prop+'-'+select.value
}
