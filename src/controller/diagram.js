// Original vector control map. The sticks follow actual deflection before
// dead-zone correction. It is instructional artwork, not a scale model.
function face(key,x,y,color){
  return `<g data-button="${key}" transform="translate(${x} ${y})" style="--face:${color}">
    <circle r="18" fill="url(#pgLip)"/><circle class="pgFace" r="15"/>
    <text text-anchor="middle" y="6" font-size="17" font-weight="730">${key.toUpperCase()}</text>
  </g>`
}
function stick(side,x,y){
  return `<g transform="translate(${x} ${y})">
    <circle r="35" fill="url(#pgLip)"/><circle r="31" fill="#041316"/>
    <g data-stick="${side}" data-button="${side}"><circle r="26" fill="url(#pgRubber)" stroke="#65808a"/>
    <circle r="22.5" fill="none" stroke="#d6dede80" stroke-dasharray="1 2.2"/>
    <circle r="18" fill="#0c2028" stroke="#1b3137"/><circle class="pgDot" r="3.25"/></g>
  </g>`
}
export function padDrawing(){
  return `<svg class="padDrawing" role="img" aria-label="Live controller input. Move the sticks or press a button to see it here." viewBox="0 0 540 352">
  <defs>
    <linearGradient id="pgShell" x1=".12" y1="0" x2=".85" y2=".93"><stop stop-color="#415867"/><stop offset=".42" stop-color="#253d49"/><stop offset="1" stop-color="#132733"/></linearGradient>
    <linearGradient id="pgLip" x1="0" x2=".15" y2="1"><stop stop-color="#020a0d"/><stop offset="1" stop-color="#73909f"/></linearGradient>
    <linearGradient id="pgRubber" x1="0" x2=".25" y2="1"><stop stop-color="#344d58"/><stop offset="1" stop-color="#0a161b"/></linearGradient>
  </defs>
  <g stroke="#718a96" fill="#172933" stroke-width="1.4">
    <path data-button="lt" d="M99 58 Q102 16 121 13 L146 13 Q163 14 167 48Z"/>
    <path data-button="rt" d="M99 58 Q102 16 121 13 L146 13 Q163 14 167 48Z" transform="translate(540 0) scale(-1 1)"/>
    <path data-button="lb" d="M71 91 Q80 48 99 42 Q121 34 177 42 L202 69Z"/>
    <path data-button="rb" d="M71 91 Q80 48 99 42 Q121 34 177 42 L202 69Z" transform="translate(540 0) scale(-1 1)"/>
    <path fill="url(#pgShell)" d="M70 96 Q84 53 128 52 Q150 51 187 62 Q212 68 270 68 Q328 68 353 62 Q390 51 412 52 Q456 53 470 96 C500 158 526 277 506 315 Q493 340 468 326 C441 308 424 251 379 245 Q270 251 161 245 C116 251 99 308 72 326 Q47 340 34 315 C14 277 40 158 70 96Z"/>
  </g>
  <g fill="none" stroke="#102831" stroke-width="1.7"><path d="M74 95Q32 267 150 248M466 95Q508 267 390 248"/><path d="M163 57Q270 219 377 57" opacity=".39"/></g>
  <g fill="#c6d5d9" text-anchor="middle" font-size="12" font-weight="580">
    <text x="132" y="31">LT</text><text x="407" y="31">RT</text>
    <text x="45" y="71">LB</text><path d="M60 67H90" stroke="#a2b4bd"/>
    <text x="495" y="71">RB</text><path d="M450 67H480" stroke="#a2b4bd"/>
  </g>
  <circle cx="270" cy="93" r="20" fill="#0a1a21" stroke="#587886" stroke-width="1.5"/>
  <path d="m259 101 9-16m-1 18 10-18m-1 17 6-11" fill="none" stroke="#9cf6d9" stroke-width="3"/>
  <g stroke="#67808b" fill="#0a181d"><circle data-button="view" cx="229" cy="137" r="13"/><circle data-button="menu" cx="311" cy="137" r="13"/></g>
  <g fill="none" stroke="#cbdce3" stroke-width="1.4"><path d="M227 141h8v-7h-8ZM225 138h-2v-6h8"/><path d="M305 133h12m-12 4h12m-12 4h12"/></g>
  <g transform="translate(193 201)"><circle r="37" fill="url(#pgLip)"/><circle r="34" fill="#081318"/>
    ${['up','right','down','left'].map((b,i)=>`<path data-button="${b}" transform="rotate(${i*90})" fill="#293d46" stroke="#506674" d="M-9 -30H9L10 -14L0 -3L-10 -14Z"/>`).join('')}
    <circle r="8" fill="#1d333d"/>
  </g>
  ${stick('ls',133,134)}${stick('rs',347,201)}
  ${face('x',373,133,'#82bafa')}${face('y',409,97,'#f8cf5f')}${face('b',445,133,'#ff8774')}${face('a',409,169,'#9ce698')}
  </svg>`
}
