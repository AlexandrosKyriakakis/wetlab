import {leadScreen} from '../panorama/row.js'

const $ = selector => document.querySelector(selector)
const count = $('#count'), mode = $('#mode'), views = $('#views')
const roles = ['left','center','right','below']
const names = ['Left','Center','Right','Below']
const pageSize = 8
const opened = new Map()
let session, first, total, lead, desk

function refresh() {
  const prior = opened.size
  for (const [index, popup] of opened) if (popup.closed) opened.delete(index)
  for (const link of views.children) {
    const open = opened.has(Number(link.dataset.index))
    const label = link.querySelector('b')
    const text = open ? 'Focus window' : 'Open window'
    if (label.textContent !== text) label.textContent = text
  }
  if (prior && !opened.size) $('#status').textContent = ''
  if (opened.size) $('#status').textContent = opened.size === total ?
    'All windows open. Focus ' + (desk ? 'Center' : 'Screen '+lead) + ' to move.' :
    opened.size + ' of ' + total + ' windows open.'
}

function render() {
  views.replaceChildren()
  views.classList.toggle('desk',desk)
  $('#pages').hidden = total <= pageSize
  const last = Math.min(first + pageSize - 1, total)
  $('#prev').disabled = first === 1
  $('#next').disabled = last === total
  $('#pages span').textContent = first + '–' + last + ' of ' + total
  const main = desk ? 'Center' : 'Screen ' + lead
  $('#hint').textContent = total === 1 ? 'Open the lab in one window.' :
    'Open ' + main + ' first, then open each remaining window from this page.'
  $('#align').hidden = total === 1
  for (let i = first; i <= last; i++) {
    const params = desk ? {pano:roles[i-1], session} : {screens:total, screen:i, session}
    const link = document.createElement('a')
    link.className = 'view' + (i === lead ? ' lead' : '') + (desk && i === 4 ? ' below' : '')
    link.dataset.index = i
    link.href = total === 1 ? '/' : '/?' + new URLSearchParams(params)
    link.target = 'wetlab-' + session + '-' + i
    const image = document.createElement('span')
    image.className = 'illustration'
    const width = desk ? 3 : total
    if (width > 1 && !(desk && i === 4)) {
      image.style.backgroundSize = 'cover, ' + Math.min(width,12)*100 + '% auto'
      image.style.backgroundPosition = 'center, '+ (i-1)*100/(width-1) + '% 50%'
    }
    const name = desk ? names[i-1] : 'Screen ' + i
    image.textContent = name + (i === lead ? ' · Controls' : '')
    link.append(image,document.createElement('b'))
    link.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      let popup = opened.get(i)
      if (!popup || popup.closed) {
        popup = window.open(link.href,link.target,'popup,width=1120,height=700,resizable=yes')
        if (!popup) {
          $('#status').textContent = 'Allow pop-ups for this local page or open the link in a new window.'
          return
        }
        opened.set(i,popup)
      }
      popup.focus()
      refresh()
    }
    views.append(link)
  }
  refresh()
}

function layout() {
  desk = mode.value === 'desk'
  $('#countLabel').hidden = desk
  total = desk ? 4 : count.valueAsNumber
  if (!Number.isSafeInteger(total) || total < 1) {
    views.replaceChildren()
    $('#pages').hidden = true
    $('#hint').textContent = 'Enter a whole number of screens, starting at 1.'
    return
  }
  $('#less').disabled = total === 1
  $('#status').textContent = opened.size ? 'Close the previous windows before opening the new layout.' : ''
  opened.clear()
  lead = desk ? 2 : leadScreen(total)
  first = 1 + Math.floor((lead-1)/pageSize)*pageSize
  session = crypto.randomUUID()
  render()
}
count.oninput = mode.onchange = layout
$('#less').onclick = () => { count.stepDown(); layout() }
$('#more').onclick = () => { count.stepUp(); layout() }
$('#prev').onclick = () => { first -= pageSize; render() }
$('#next').onclick = () => { first += pageSize; render() }
window.addEventListener('focus',refresh)
setInterval(() => {
  if (!document.hidden && Array.from(opened.values()).some(w => w.closed)) refresh()
}, 1000)
layout()
