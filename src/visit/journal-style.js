export const journalStyle=`
*{box-sizing:border-box}
:root{--ink:#102d32;--quiet:#52686b;--line:#ccdad6;--accent:#006858;--wash:#edf6f0;--paper:#fffffc;--pad:clamp(20px,5vw,70px)}
body{margin:0;background:#e5eae7;color:var(--ink);font:16px/1.52 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif}
main{max-width:1110px;margin:auto;padding:22px 14px 20vh}
header,article{background:var(--paper);margin:0 0 28px;box-shadow:0 8px 25px #1236340a;overflow-wrap:anywhere;scroll-margin-top:14px}
header{padding:var(--pad)}
header>.line{border-bottom:1px solid var(--line);padding-bottom:20px}
h1,h2{font-family:Georgia,"Times New Roman",serif;font-weight:400;line-height:1.08;text-wrap:balance;letter-spacing:-.034em;margin:0}
h1{font-size:clamp(44px,7vw,78px);margin-top:.56em}
h2{font-size:clamp(32px,4.6vw,52px);max-width:20em}
p{margin:.48em 0 1.2em}
h3,.kicker,.count,.run,footer,.line span,.line small,nav b,nav small{font:600 12px/1.5 "SFMono-Regular",Menlo,Consolas,monospace;letter-spacing:.035em}
h3,.kicker{margin:0;color:var(--accent);text-transform:uppercase;letter-spacing:.075em}
a{color:var(--accent);text-underline-offset:3px;text-decoration-thickness:1px}
a:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.line,.run{display:flex;justify-content:space-between;align-items:center;gap:6px 20px;flex-wrap:wrap}
strong{font-weight:650;font-size:23px;letter-spacing:-.04em}
strong .logo{font:italic bold 24px/1 Arial,sans-serif;letter-spacing:1px;color:var(--accent);margin-right:.18em}
header>.line span,.stamp{color:var(--accent)}
.intro{font-size:1.12em;max-width:57ch}
.run{justify-content:flex-start;color:var(--quiet);margin-bottom:.6em}
.count{color:var(--accent)}
nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8%;margin:44px 0}
.set{display:flex;flex-direction:column;border-top:3px solid var(--accent);padding-top:18px}
.second{--accent:#305783;--wash:#edf2f7}
.set h2{font-size:clamp(28px,3.6vw,38px);margin:.3em 0 .1em}
.set p{color:var(--quiet);font-size:.92em}
.set ol{list-style:none;margin:auto 0 0;padding:0;border-top:1px solid var(--line)}
.set a{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:13px;align-items:baseline;color:var(--ink);text-decoration:none;border-bottom:1px solid var(--line);padding:13px 0;font-weight:500;font-size:.94em}
.set a:hover,.set a:focus-visible{background:var(--wash)}
.set b,nav small{color:var(--accent)}
.note{padding:1em 1.25em;background:var(--wash);border-left:3px solid var(--accent)}
.end{font-size:.85em;color:var(--quiet);max-width:80ch;margin:0}
.leaf{padding:calc(var(--pad)*.7) var(--pad)}
.leaf h2{margin:.35em 0 .8em}
.stamp,footer{padding:20px var(--pad);border-top:1px solid var(--line);color:var(--quiet)}
.stamp{background:var(--wash);border-top:3px solid var(--accent)}
.stamp a{font-size:.9em}
.body{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr);gap:5%;align-items:start}
.calc{background:var(--wash);color:var(--accent);font-weight:600;padding:12px 16px;margin:-.3em 0 1.5em;border-radius:3px}
.prompt{padding:24px clamp(16px,2.7vw,36px);background:var(--wash);color:var(--accent)}
.prompt .line{gap:8px}
.prompt p{font:italic 1.22em/1.4 Georgia,serif;margin:.77em 0 1em}
.draft{white-space:pre-wrap;unicode-bidi:plaintext;tab-size:4;color:var(--ink);overflow-wrap:anywhere;border-top:1px solid var(--line);padding-top:17px}
.blank{height:11.25em;background:repeating-linear-gradient(transparent 0 calc(2.25em - 1px),#8fa5a793 calc(2.25em - 1px) 2.25em)}
.refs{margin-top:36px;padding-top:22px;border-top:1px solid var(--line)}
ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));list-style:none;padding:0;gap:15px 5%;font-size:.875em;margin:1em 0 0}
ul span{display:block;font-size:.91em;color:var(--quiet);margin-top:4px}
.paper{display:none}
@media screen and (max-width:800px){.body,nav,ul{grid-template-columns:minmax(0,1fr);gap:1.45em}.body{gap:.64em}.set a{font-size:1em}nav{margin:2em 0}.leaf h2{font-size:2.1em}}
@media screen and (max-width:490px){main{padding:0 0 15vh}.set a{gap:9px}.set small{font-size:11px}.stamp,.line{gap:12px}header{padding-top:28px}.leaf{padding-top:24px}header,article{margin-bottom:14px}}
@page{size:A4;margin:16mm 15mm 15mm}
@media print{
  :root{--pad:0px;--paper:white}
  body{color:#172829;font-size:10.4pt;line-height:1.38;background:white}
  main{padding:0;max-width:none}
  header,article{box-shadow:none;margin:0}
  article{break-before:page}
  header>.line{padding-bottom:10pt}
  h1{font-size:39pt}h2{font-size:23pt}
  .set h2{font-size:19pt}
  h3,.kicker,.count,.run,footer,.line span,.line small,nav b,nav small{font-size:8.5pt}
  nav{margin:25pt 0;gap:5%}.set a{padding:8pt 0;gap:8pt}
  .note,.calc,.prompt,.stamp{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .stamp{padding:10pt 8pt;margin-bottom:18pt}.stamp a{display:none}.paper{display:inline}
  .leaf h2{max-width:25em;margin-bottom:.65em}
  .body{display:block}
  .evidence,.calc{break-inside:avoid}
  .evidence p{margin:3pt 0 8pt}
  .calc{padding:5pt 8pt;margin:3pt 0 8pt}
  .prompt{padding:9pt 12pt;box-decoration-break:clone;-webkit-box-decoration-break:clone}
  .prompt p{font-size:12pt;margin:.34em 0 .44em;break-after:avoid}
  h3,.line,h1,h2,.kicker{break-after:avoid}
  .draft{padding-top:7pt;orphans:3;widows:3}
  .blank{height:91pt;background:repeating-linear-gradient(transparent 0 17.4pt,#a3b8b7 17.4pt 18pt);print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .refs{margin-top:11pt;padding-top:9pt;break-inside:avoid}
  ul{gap:7pt 4%;font-size:9.1pt;margin-top:6pt}ul span{font-size:8pt;margin-top:1pt}
  li{break-inside:avoid}
  footer{padding:8pt 0 0;margin-top:13pt;break-before:avoid}
}`
