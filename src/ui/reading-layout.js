import {icon,esc,brand,iris} from './shared.js'
import {chapters,readRefs} from '../reading.js'
import atlas from '../../references/atlas/index.json' with {type:'json'}
import {shots} from './reading-film.js'

export const action=(cmd,key,label,cls='',hint=label)=>`<button type="button" data-rr="${cmd}" aria-label="${esc(hint)}" title="${esc(hint)}" class="${cls}">${key?icon(key,17):''}${label?'<span>'+esc(label)+'</span>':''}</button>`
const tabs=[['watch','Eye','Watch'],['chart','ChartNoAxesCombined','Figures'],['images','GalleryHorizontalEnd','Images'],['log','History','Record'],['write','NotebookText','Essays'],['iris','Sparkles','Iris']]
export function footnotes(ids){
  const sources=[...readRefs(ids),...atlas.filter(r=>ids.includes(r.id))]
  return sources.map(r=>`<a class="rrSource" target="_blank" rel="noopener noreferrer" href="${esc(r.url)}">
    ${icon('BookOpen',15)}<span><strong>${esc(r.title)}</strong><small>${esc(r.publisher)}</small><span>${esc(r.locator)}</span></span>${icon('ArrowUpRight',16)}
  </a>`).join('')
}
export function readingLayout(role){
  const central=['center','single'].includes(role)
  const start=action('start','Play','Start review','rrGo','Start a local review of KEYNOTE-177')
  return `<header class="rrHeader">
    <span class="rrLogo">${brand}<b>Moneta</b><i></i><span>Reading room</span></span>
    <nav aria-label="Reading room views">${tabs.filter(([id])=>central||id!=='watch').map(([id,ic,label])=>action('tab-'+id,ic,label)).join('')}</nav>
    <div class="rrTools">
      <span class="rrConnection"></span>
      ${role==='center'?action('spread','Layers','All displays','rrSpread','Compare gallery images across the connected screens'):''}
      ${central?action('speaker','VolumeX','','rrSpeaking','Read chapters aloud'):''}
      ${action('source','BookOpen','','','Sources and API')}
      ${action('files','Download','Reports','rrReports','Reports and past reviews')}
      ${action('close','X','','rrClose','Back to the lab · Escape')}
    </div></header>
    <div class="rrWork">
      <main class="rrMain">
        <section class="rrPage rrWatch" data-page="watch">
          <div class="rrFilmArea">
            <div class="rrFeed" aria-label="Live 3D view of the published study display. Drag to pan, scroll to zoom, double click to reset."></div>
            <div class="rrLens"><span class="rrLensName"></span>
            <div>${action('smaller','ZoomOut','','','Zoom out')}${action('reset','Focus','','','Reset framing')}${action('larger','ZoomIn','','','Zoom in')}</div></div>
            <div class="rrCaption"></div>
            <div class="rrFilmTools">
              <div class="rrPick">${['Auto',...shots].map((s,i)=>action('camera'+i,null,s)).join('')}</div>
              ${action('place','Orbit','360°','','Follow this reading from three panoramic viewpoints')}
              ${action('walk','Footprints','Walk','','See the study on the monitors as you walk')}
              ${action('cc',null,'CC','','Narration captions')}
              ${action('wide','Maximize','','','Expand the 3D view')}
            </div>
          </div>
          <article class="rrWatchCard"></article>
        </section>
        <section class="rrPage" data-page="chart"><div class="rrChart"></div></section>
        <section class="rrPage" data-page="images"><div class="rrImages"></div></section>
        <section class="rrPage" data-page="log">
          <article class="rrLogIntro"></article><div class="rrPaper"><div class="rrPaperHeader"><h3>Activity</h3>
          <span class="rrEventsCount"></span></div><div class="rrEvents" role="log" aria-label="Reading progress" aria-live="off"></div></div>
        </section>
        <section class="rrPage" data-page="write">
          <article class="rrNotesLeft"><div class="rrWritingIntro"></div></article>
          <div class="rrWriter"></div>
        </section>
        <section class="rrPage" data-page="iris">
          <article class="rrTalkCard"></article>
          <div class="rrChat">
            <div class="rrChatTop">${iris}<b>Ask Iris</b>${action('answers','VolumeX','','','Read answers aloud')}</div>
            <div class="rrMessages" role="log" aria-live="polite"></div>
            <div class="rrSuggestions">${['What is happening?','Why this stage?','What should I write?','Why the previous scene?'].map((q,i)=>action('ask'+i,null,q)).join('')}</div>
            <form class="rrAsk"><input aria-label="Question about the published study" placeholder="Ask about this chapter…" maxlength="420" autocomplete="off" required>
             ${action('speak','Mic','','','Speak a question on this computer · V')}
             <button aria-label="Send question" title="Send question">${icon('ArrowUp',18)}</button></form>
          </div>
        </section>
        <section class="rrPage" data-page="source">
          <article class="rrReference"></article>
          <article class="rrApi">
            <span class="rrKicker">Local API</span><h2>Send the question</h2>
            <p>One request starts the full reading. It continues after you close the viewer. You can also start here using the button below.</p>
            <pre class="rrCurl"></pre>
            <div class="rrActions">${action('copy','Copy','Copy request')}${start}</div>
            <p class="rrPlain">GET /api/reviews/current</p>
            <p>Only the fixed case is available through this endpoint. The software reads a local table of published statistics. Opening a source link is optional.</p>
            ${footnotes(['oncology-10'])}
            <h3>Inspiration</h3><p>The lab tour supplied the topic. Ginkgo inspired the request and review experience. KEYNOTE-177 is a separate study.</p>
            ${footnotes(['oncology-11','oncology-12'])}
          </article>
        </section>
        <section class="rrPage" data-page="files">
          <article class="rrExports"></article>
          <article><span class="rrKicker">This computer</span><h2>Past reviews</h2><div class="rrHistory"></div></article>
        </section>
      </main>
      <div class="rrNotice" hidden role="status"></div>
    </div>
    <footer class="rrFooter">
      <div class="rrSubtitles" hidden><span class="rrKicker"></span><span></span></div>
      <div class="rrTimeline">
        <button type="button" class="rrToNow" data-rr="live"><i></i><span></span></button>
        <div class="rrTrack"><div></div></div><span class="rrClock"></span>
        <button type="button" class="rrRecord" data-rr="files" aria-label="Reports and past reviews" title="Reports and past reviews">${icon('FileText',15)}<span></span></button>
      </div>
      <div class="rrChapters" aria-label="Reading chapters">
        ${chapters.map((c,i)=>`<button data-rr="read${i}"><b>${i}</b><span>${esc(c.short)}</span><i></i></button>`).join('')}
      </div>
    </footer>`
}

export function libraryCard(job,selected,tab,scene){
  const movie=tab==='watch'&&Number.isInteger(scene)
  if(movie)selected=scene
  const current=chapters[selected],active=job?.status==='running'
  if(!movie&&job?.intro?.status==='playing'&&job.status==='running'){
    return `<span class="rrKicker">Introduction · ${esc(job.id)} · ${job.intro.items.length}/6 filed</span>
      <h2>${esc(job.intro.title)}</h2>
      <p>The introduction is under way. This review will continue automatically into the five chapters on the published trial.</p>
      <div class="rrActions">${action('tab-log','History','Record')+action('files','BookOpen','Reports')}</div>`
  }
  if(!movie&&job?.status==='interrupted'){
    const filed=job.stages[selected]
    return `<span class="rrKicker">Interrupted · ${esc(job.id)} · ${job.stages.length}/5 filed</span>
      <h2>${esc(filed?.title||job.title)}</h2><p>${esc(job.reason)}</p>
      ${filed?'<p>'+esc(filed.finding)+'</p>':''}
      <div class="rrActions">${action('files','BookOpen','Past reviews')+action('start','Play','Start new review','rrGo')}</div>`
  }
  if(movie&&!current)return `<span class="rrKicker">film · The request</span>
      <h1>KEYNOTE-177</h1><h2>What changed with longer follow-up?</h2>
      <p>Three reports follow the same study. Look for what the authors measured, when they measured it and what they could conclude.</p>
      <div class="rrHint">${icon('Play',18)}<span>Use the menu above the film to revisit a figure. The film has its own clock. Your review stays separate.</span></div>
      <div class="rrActions">${action('return-review','ArrowLeft','Back to review')}</div>`
  if(!current){
    const waiting=!!job,once=tab==='write'
    return `<span class="rrKicker">${waiting?'Local request received':'Colorectal cancer · A case study'}</span>
      <h1>KEYNOTE-177</h1><h2>What changed with longer follow-up?</h2>
      <p>Watch one trial unfold across three publications. Iris explains the results and the limits of a claim about cure.</p>
      <div class="rrHint">${icon('BookMarked',18)}<span>${once?'You have five separate essays. The editor saves your writing locally.':'The reading runs by itself. Take notes at any time, or come back to a saved chapter.'}</span></div>
      <div class="rrActions">${!waiting?(tab==='watch'?action('narrate','AudioLines','Start with Iris','rrGo')+action('tour','Footprints','Start on foot','','Start a narrated review and walk to each monitor automatically')+action('start','Play','Start review','','Start without narration'):action('start','Play','Start review','rrGo'))+'<small>2 min 28 s</small>':action('tab-log','History','Follow the record')}</div>
      <small class="rrScope">Historical group results. No new experiment, patient data or treatment advice. Chapters 0–4 are reading topics, separate from trial phases and discovery stages.</small>`
  }
  const filed=selected<(job?.stages.length||0)
  return `<span class="rrKicker">${movie?'film · ':''}${esc(current.year)} · ${job?.visitId&&!movie?'B'+selected+' · KEYNOTE-177':'Chapter '+selected}${!movie&&filed?' · Presented':''}</span><h2>${esc(current.title)}</h2>
    <p>${esc(current.finding)}</p>
    <div class="rrMath">${esc(current.calculation)}</div>
    <h4>Why it matters</h4><p>${esc(current.why)}</p>
    <div class="rrLimit"><h4>Limit of the evidence</h4><p>${esc(current.limit)}</p></div>
    <div class="rrActions">${movie?
      (filed&&job.status==='completed'?action('film-essay','NotebookText','Write essay')+action('film-chart','ChartNoAxesCombined','See figure'):'')+
      action('return-review','ArrowLeft','Back to review'):
      tab==='write'?action('source','BookOpen','See sources'):action('write','NotebookText','Write essay')+action('source','BookOpen','Sources')}
    ${!movie&&!active&&['write','watch'].includes(tab)?action('repeat','Play','Play chapter'):''}
    ${!movie&&!active&&selected===4&&tab==='watch'?action('files','Download','Reports','rrGo'):''}</div>`
}
