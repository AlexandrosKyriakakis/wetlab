// A closed reading guide. A whole question selects a public note, never a
// command. Scene numbers start at 1. Essay labels A0–A4 and B0–B4 start at 0.
export function normal(value){
  return value.normalize('NFKC').toLowerCase().replace(/[’‘ʼ]/g,"'")
    .replace(/\b(what|where|when|who|why|how)(?:'| )?s\b/g,'$1 is')
    .replace(/\ba[. ]*p[. ]*i\b/g,'api').replace(/\bi[. ]+d\b/g,'id')
    .replace(/\ba (two|[0-4])\b/g,(_,n)=>'a'+(n==='two'?'2':n))
    .replace(/\bp[. ]*f[. ]*s\b/g,'pfs').replace(/\bo[. ]+s\b/g,'os')
    .replace(/\bp[. ]*d[. ‐‑–—-]*(l[. ]*)?(?:1|one)\b/g,(_,l)=>l?'pdl1':'pd1')
    .replace(/\bm[. ]*s[. ]*i[. ‐‑–—-]*(?:h|high)\b/g,'msih').replace(/\bd[. ]*m[. ]*m[. ]*r\b/g,'dmmr')
    .replace(/\bkey[ -]?note[ ‐‑–—-]?(?:177|one (?:seven seven|seventy seven))\b/g,'keynote')
    .replace(/\b(vx)[ ‐‑–—-]?770\b/g,'vx770').replace(/\bfollowup\b/g,'follow up')
    .replace(/\bcolou?r/g,'colour').replace(/\//g,' and ').replace(/\.(?!\d)|[?!,'“”"‐‑–—-]/g,' ')
    .replace(/\s+/g,' ').trim().replace(/^(?:(?:hey|hi|okay|ok|so) )?(?:iris )?(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:tell me |help me understand )?/,'')
    .replace(/ (?:please|iris|in plain (?:english|language)|in simple (?:words|terms))$/,(suffix,i,s)=>suffix===' iris'&&/\b(?:follow|ask|talk to|speak to) iris$/.test(s)?suffix:'')
}
const display=s=>s.replace(/P D L one/g,'PD-L1').replace(/P D one/g,'PD-1')
const two=t=>String(t).padStart(2,'0')
const time=t=>two(Math.floor(t/60000))+':'+two(Math.floor(t/1000)%60)+(t%1000?String(t%1000/1000).slice(1):'')
const short=(a,b)=>b&&a.length+b.length<300?a+' '+b:a
const noun=s=>s.replace(/^(?:the meaning of )?(?:the |a |an )?(?:(?:scene|part|section|clip) (?:about|on) )?/,'')
const names={
  'visit-room':'room|wet lab|wet laboratory|dry lab|wet and dry labs|difference between a wet lab and a dry lab|lab|glassware',
  'visit-terminal':'api|request|id|run id|request id|wall tablet|terminal|progress bar',
  'visit-tubes':'a2|a2 label|tubes|test tubes|rack|tube rack|blue rack',
  'visit-fridge':'fridge|refrigerator|incubator|two cabinets|cabinets',
  'visit-balance':'balance|scale|weighing pan|glass panels',
  'visit-arm':'robot|arm|robot arm|robotic arm|gripper|carrier',
  'visit-reader':'reader|transmission|transmittance|light transmitted',
  'visit-water':'tablet by the reader|water tablet|bright line',
  'visit-desk':'desk|office|monitor|chart and table',
  'intro-optics':'optics|glass|glass reference|glass example|nist',
  'optics-0':'glass filter|filter|glass request|1992',
  'optics-1':'10%|ten percent|10 percent|10% label|nominal',
  'optics-2':'reference year|baseline|1974|starting values',
  'optics-3':'bars|five bars|wavelength|nm|nanometres|nanometers|465 nm|590 nm',
  'optics-4':'relative change|0.06|635 nm|0.60%',
  'optics-5':'glass limit|0.5%|0.50%|filter result',
  'intro-water':'water|light in water|absorption|water example',
  'water-0':'distance|one metre|one meter|path length',
  'water-1':'61|61 wavelengths|absorption table',
  'water-2':'fraction|detector','water-3':'curve|dot|moving dot',
  'water-4':'blue and red|red and blue|red light|blue light|450 nm|650 nm|water result',
  'water-5':'spectrum|absorption spectrum',
  'intro-density':'mass of water|water mass|temperature comparison',
  'density-0':'temperatures|case a and case b','density-1':'volume|100 ml|ml|cylinder',
  'density-2':'case a|density|grams|4 °c','density-3':'case b|30 °c',
  'density-4':'denser case|0.43 g|mass difference','density-5':'mass report',
  'intro-archive':'archive|discovery archive|five stages|stages 0 to 4|stages zero to four',
  'archive-0':'five folders|reading order|five cards',
  'archive-1':'ivacaftor|vx770|kalydeco','archive-2':'binding|adme|cftr',
  'archive-3':'flat layer|cell sheet','archive-4':'organoid|organoids|3d organoid|3d model',
  'archive-5':'oversight|external review|animal study',
  'intro-study':'change of subject|two medicines',
  'primer-name':'pembro|pembrolizumab|keytruda|pembrolizumab and keytruda|keytruda and pembrolizumab|antibody|monoclonal antibody',
  'primer-cell':'t cell|t cells|t lymphocyte|blue cell|micrograph|electron micrograph|cell picture|cell photo',
  'primer-signal':'checkpoint|immune checkpoint|pd1|pdl1|pd1 and pdl1|pdl1 and pd1|pd1 vs pdl1|difference between pd1 and pdl1',
  'primer-target':'immunotherapy|checkpoint inhibitor|checkpoint inhibitors',
  'primer-history':'history|nobel prize|tasuku honjo|honjo|james allison|1992 discovery',
  'primer-group':'msih|dmmr|msih and dmmr|msih or dmmr|difference between msih and dmmr|tumour features',
  'reading-0':'study|trial|clinical trial|clinical study|clinical reading|keynote|keynote trial|colorectal cancer study|three reports',
  'reading-1':'participants|study group|two groups|groups|metastatic|307|153 and 154',
  'reading-2':'pfs|progression free survival|median pfs|first report|earlier report|8.3 months|8.3|16.5|8.2|16.5 months|8.2 months|16.5 and 8.2',
  'reading-3':'os|overall survival|p value|threshold|cutoff|planned analysis|planned test|0.036|0.025|inconclusive|unreached median',
  'reading-4':'follow up|longer follow up|later report|five year survival|5 year survival|crossover|cross over|crossing over|10.6 percentage points|10.6|54.8%|44.2%|54.8% and 44.2%',
  'reading-5':'cure|conclusion|final scene|end of the film'
}
const aliases=new Map(Object.entries(names).flatMap(([id,text])=>text.split('|').map(n=>[n,id])))

// Exact conversational turns. “Here” and “this” restore the film position.
// Short follow-ups about “that” keep the last answer in focus as playback moves.
const turns={
  spoken:/^(?:(?:read |show me )?(?:the )?(?:transcript|narration|captions)|what (?:did|does) (?:iris|the narrator|the narration) (?:say|just say)(?: here| in (?:this|that) scene)?)$/,
  help:/^(?:help|hello|hi|where (?:do|should) i start|what can (?:i ask(?: you)?|you (?:do|explain))|i m lost)$/,
  time:/^(?:time|timing|timestamp|(?:what|which) (?:time|scene|part|section|stage|chapter) (?:is this|(?:are we|am i) (?:at|on|in))|where are we|when is this|how long (?:is|does) (?:this|it)(?: scene)?(?: last)?)$/,
  question:/^(?:question|goal|purpose|what (?:is|was) (?:the |our |this )?(?:original |main )?(?:question|request|goal|purpose)|what question (?:does this answer|are we (?:asking|answering))|what is being compared|what are we (?:trying to (?:find out|learn|answer)|comparing)|what did (?:we|i) ask)$/,
  why:/^(?:why|why (?:now|this|that)(?: (?:step|stage|scene|part))?|why (?:does (?:this|that|it) matter|is (?:this|that|it) (?:happening|important|here|relevant))|why (?:are we (?:here|looking at (?:this|that)|doing this|watching this)|should i care|it matters)|what is the point(?: of (?:this|that))?)$/,
  write:/^(?:notes|writing|essay|(?:writing |essay )?prompt|what (?:can|could|should|do) i (?:write|put|include|jot down|note)(?: down(?: here)?| here| about(?: this(?: part| scene)?| that| here| it)?| in (?:my |the )?(?:notes|notebook|essay|workbook))?|what am i supposed to write|give me (?:an? )?(?:writing |essay )?(?:prompt|idea|question|hint)|how can i write about (?:this|that)|show me (?:the |my )?(?:essay |writing )?prompt|help me (?:take notes|with my (?:notes|essay))|what is (?:the |my )?(?:essay |writing )?prompt)$/,
  source:/^(?:give me a source|how do i know this is true|what (?:evidence do we have|is the evidence)|where (?:was|were) (?:this|it|the data|the numbers) published|(?:show me |list |cite )?(?:the |your |its )?(?:source|reference|citation|paper)s?|where (?:is (?:this|that|it) from|did (?:you|they) get (?:this|that|these numbers|those numbers|the data)|(?:did|do|does) (?:this|that|it|the data|(?:these|those|the) (?:figures|numbers|results)) come from)|what (?:is|are) (?:your |the |its )?sources?|can i see (?:the |your )?sources?|how do (?:you|we|they) know(?: that)?|who (?:said|wrote|published) (?:it|that|this)|which paper is this|where can i (?:check|verify|read) (?:this|that|it))$/,
  limit:/^(?:limitations?|limits?|caveats?|what (?:are (?:the |its )?(?:limits|limitations|caveats)|is (?:missing|uncertain|the limit|the caveat)|can t (?:we|i) (?:say|tell|conclude)|can (?:i|we) (?:conclude|claim|say|learn)(?: from (?:this|that))?|(?:can t|cannot|doesn t|does|can|did) (?:this|that|it) (?:not )?(?:show|prove|tell (?:me|us)|establish)|to keep in mind)|is (?:that|it|this) (?:real|real or a simulation|proof|conclusive)|does (?:that|this) prove anything)$/,
  recap:/^(?:recap|summary|sum it up|what (?:did (?:we|they) (?:find|learn|see)|should i (?:remember|take away)|is (?:the )?(?:main |key )?(?:idea|point|takeaway|result|answer|finding))|(?:what (?:are|were) |explain )?(?:the |these |those )?(?:numbers|results|findings|figures)|what do (?:those|these|the) (?:numbers|figures|percentages|bars) (?:mean|show))$/,
  what:/^(?:now|here|this|what|current (?:scene|view|step)|explain what i am seeing|what is on right now|how do i read (?:this|the) (?:chart|table|graph)|what (?:do i see|is (?:this|happening|going on|on (?:the )?screen|this (?:view|scene|part) (?:about|showing))|are we (?:doing|seeing|reading|looking at|watching)|am i (?:seeing|watching|looking at|learning))(?: here| now| right now)?|what does (?:this|it|that)(?: (?:picture|slide|image|drawing|diagram))? mean|explain (?:this|it|that)(?: (?:view|scene|part|step|picture|drawing|diagram))?(?: again| simply| like i m (?:5|five))?|more|tell me more|say that again|repeat that)$/
}

const questions=[
  ['spoken',/^(?:(?:show me |read )?(?:the )?(?:transcript|narration|captions) (?:for|from|of) (.+))$/],
  ['source',/^(?:(?:what (?:is|are) )?(?:the )?(?:sources?|references?|evidence|citations?) (?:for|behind|of) (.+)|where (?:do|did|does) (.+) come from|who (?:published|reported) (.+))$/],
  ['write',/^(?:(?:what (?:can|should|could|do) i write|give me a prompt|(?:essay |writing )?prompt|notes?) (?:on|for|about) (.+)|what (?:is|was) (?:the )?(?:writing |essay )?prompt for (.+))$/],
  ['time',/^(?:(?:which|what) (?:scene|section) (?:covers|mentions|is about|shows) (.+)|what (?:happens|happened|did i see|scene starts|scene plays|scene is on) (?:at )?([0-9:.]+)|when (?:is|was|does|did) (.+?)(?: start| begin| end| appear)?|(?:where(?: in the film)?|what time) (?:is|was|does|did) (.+?)(?: start| begin| end| appear| in the film)?|(?:time|timing|timestamp) (?:for|of) (.+)|how long (?:is|was|does) (.+?)(?: last)?)$/],
  ['why',/^(?:why (?:is|was) (.+?) (?:important|here|relevant)|why (?:does|did) (.+) matter|why (.+))$/],
  ['limit',/^(?:(?:what are )?(?:the )?(?:limits?|limitations?|caveats?) (?:of|for) (.+)|what (?:does|did|can) (.+) (?:not show|prove|establish))$/],
  ['question',/^(?:what (?:is|was) (?:the )?(?:question|goal|purpose) (?:in|of|for|behind) (.+))$/],
  ['recap',/^(?:what happened in (.+)|what (?:does|did|do) (.+) (?:show|say|tell us)|recap (.+)|summari[sz]e (.+))$/],
  ['term',/^(?:what (?:is|are|was|were) (.+)|what (?:does|do) (.+) (?:mean|stand for)|what do you mean by (.+)|(?:explain|define|about|what about|more about|the meaning of|remind me about) (.+))$/]
]
const direct=[
  ['visit-room',/^(?:what makes (?:this |a )?(?:wet )?lab wet|what makes this a wet lab)$/],
  ['visit-arm',/^(?:what (?:does|did|is) the (?:robot|arm|robot arm|gripper) (?:carry|hold|move|carrying|holding|doing)|is the robot real)$/],
  ['optics-2',/^(?:why did they choose 1974|why is 1974 the baseline)$/],
  ['optics-5',/^(?:did (?:the glass|the filter|it) pass|why did (?:the glass|the filter) fail)$/],
  ['water-4',/^(?:why (?:is|does) (?:red|red light) (?:lower|drop more)|what is the difference between (?:red and blue|blue and red))$/],
  ['density-4',/^(?:which (?:one|case) (?:weighs more|is heavier|is denser)|why are the weights different)$/],
  ['primer-name',/^(?:are (?:pembrolizumab and keytruda|keytruda and pembrolizumab) the same(?: medicine| drug)?|what is the brand name (?:of|for) pembrolizumab)$/],
  ['primer-cell',/^(?:whose (?:t )?cell is this|is (?:this|the) (?:t cell|picture|photo|image|micrograph) from (?:the trial|the study|keynote)|who (?:took|published) (?:this|the) (?:photo|micrograph))$/],
  ['primer-history',/^(?:who discovered pd1|when was pd1 discovered|who won the nobel prize)$/],
  ['reading-1',/^(?:who (?:took part|participated)(?: in (?:(?:the|this) (?:study|trial)|keynote))?|who was in (?:the|this) (?:study|trial)|how many (?:people|participants) (?:were there|took part|were in (?:(?:the|this) (?:trial|study)|each group)))$/],
  ['reading-2',/^(?:what (?:stops|stopped) the clock|what (?:do|did) the dots (?:show|mean))$/],
  ['reading-3',/^(?:did (?:the planned test|the test) pass|why did (?:it|the test|the planned test) (?:miss the cutoff|fail)|why didn t (?:it|the test) pass)$/],
  ['reading-4',/^(?:how many people (?:crossed over|switched treatments)|what did the later paper (?:say|show)|how many were alive at five years)$/],
  ['reading-5',/^(?:does (?:this|that|survival|five year survival|5 year survival|being alive after five years|surviving five years|the trial) (?:prove|mean|show) (?:a cure|they were cured|the cancer was gone)|were they cured|is (?:survival|that|this) (?:the same as )?a cure|did they find a cure)$/]
]
const first=s=>s.match(/^.*?[.?!](?=\s|$)/)?.[0]||s
const previous=/^(?:(?:the )?(?:previous|preceding|earlier|prior|last) (?:view|step|scene|clip|section|part)|previous|before this|one back|what (?:just happened|(?:was|came|happened) (?:just )?before(?: this)?|did (?:we|i) just (?:see|watch|hear|read|learn)))$/
const next=/^(?:(?:the )?next(?: (?:scene|clip|step|view|section))?|after this|what (?:is|comes|happens|will happen) (?:next|after this)|what do we see next)$/
const recapPrior=/^(?:it|that|there|last answer|your (?:last|previous) answer|that (?:scene|part|clip))$/
const current=/^(?:this|now|here|this (?:scene|view|clip|section|part|step|topic)|current (?:scene|view|clip|section|part|step|topic))$/
const follow=/^(?:more|why|what is uncertain|sources?|references?|limits?|prompt|writing prompt|tell me more|repeat that|say that again)$|\b(?:that|those|it|its|there)\b/

// Spoken and printed labels in the shorter cut. Only rewrite an index next
// to its label so a number in a published result never becomes a scene.
const digits='zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
const positions='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ')
function clinicalWording(q){
  return q.replace(/\b(essay|stage|chapter|scene|section|part|clip) (?:number |#)?(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d\d?)\b/g,
    (_,unit,n)=>unit+' '+(digits.indexOf(n)<0?n:digits.indexOf(n)))
    .replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) (scene|section|clip|part|essay)\b/g,
      (_,n,unit)=>unit+' '+(positions.indexOf(n)+1))
    .replace(/\b(?:b|bee) (zero|one|two|three|four|[0-4])\b/g,(_,n)=>'b'+(digits.indexOf(n)<0?n:digits.indexOf(n)))
    .replace(/^(?:what (?:is|was)|explain) ((?:the )?(?:(?:essay|stage|chapter|part|scene|clip) )?(?:b[0-4]|\d{1,2})) about$/,'recap $1')
    .replace(/^(?:what (?:do|does) (pfs and os|os and pfs) (?:stand for|mean)|how is pfs different from os)$/,'pfs vs os')
    .replace(/^(?:what (?:did|does) the planned (?:test|analysis|comparison) (?:show|find|establish)|what was the result of the (?:planned )?test)$/,'did the planned test pass')
    .replace(/\bfinal essay\b/g,'essay 5')
    .replace(/^what (?:is|was) (?:next )?(before|after) /,'$1 ')
    .replace(/^(?:where|when) (?:does|did) (?:the|this) (?:replay|film) (?:start|begin)$/,'when does scene 1 start')
    .replace(/^how long is (?:this|the) (?:clinical )?replay$/,'how long is this film')
    .replace(/^what (?:can|could) i (?:say|conclude) about this$/,'what can i conclude from this')
    .replace(/^what (?:did|do) (?:the|these) (?:(?:three|3) )?(?:reports|papers) (?:show|tell us|establish|say)$/,'recap the conclusion')
    .replace(/^what (?:did|do) (?:we|they|the researchers) compare$/,'what is being compared')
    .replace(/^(?:did (?:they|the trial|the reports) (?:show|prove) a cure|was a cure established)$/,'does the trial prove a cure')
    .replace(/^why (?:was|is) (?:the|this|that) (?:result|comparison) (?:uncertain|inconclusive)$/,'why did the planned test fail')
    .replace(/^what (?:is|was) (?:this (?:trial|study)|(?:the|this) (?:actual )?(?:trial|study) called)$/,'what is keynote')
    .replace(/^what (?:is happening|did i just see) at /,'what happens at ')
    .replace(/^what (?:time|scene) (?:is|was) (?:it|that)$/,'when was that')
    .replace(/^what (?:does|did) that (?:number|result|figure) mean$/,'what do those numbers mean')
}
const clinicalSubjects={
  'primer-name':'medicine lesson|medicine introduction|medicine section|introduction|primer|medicine name|drug name|two names|brand|two medicines',
  'primer-cell':'lymphocyte|blue picture|healthy donor|t cell image|cell image|cell photograph',
  'primer-history':'1992|2018|discovery of pd1|nobel',
  'primer-group':'biomarkers|biomarker|study population|tumor features',
  'reading-0':'reading|reading request|request|trial reading|clinical section|three papers|reading question|clinical question|five chapters|five stages',
  'reading-1':'group assignment|random assignment|153|154|153 and 154 people',
  'reading-2':'2020 report|first paper|pfs figures|pfs numbers|median progression free survival|progression',
  'reading-3':'2022 report|second report|second paper|os figures|os numbers|planned comparison|planned result|p|statistical threshold|survival test',
  'reading-4':'2025 report|third report|third paper|five year figures|five year follow up|5 year follow up|later paper|percentage points|10.6 points|54.8 and 44.2|96 of 154|96',
  'reading-5':'last chapter|final chapter|review conclusion|conclusion of the study|limits of the evidence'
}
const clinicalNames=new Map(Object.entries(clinicalSubjects).flatMap(([id,text])=>text.split('|').map(n=>[n,id])))

// Spoken variants select the same notes as written questions. Only rewrite
// complete turns. “On screen” explicitly follows playback, even after “those”.
const spokenTurns=[
  [/^(?:(?:explain )?what (?:i (?:am|m)|we (?:are|re)|am i|are we) (?:seeing|watching|looking at)(?: on (?:the )?screen)?(?: here)?(?: (?:right )?now)?|what is (?:happening|going on) (?:in this (?:scene|clip)|here (?:right )?now)|what does this (?:slide|scene|clip|screen|picture) show|what does this (?:slide|screen) mean|(?:explain|walk me through) this (?:screen|scene|clip|slide))$/,'what am i seeing now'],
  [/^(?:repeat the narration|what did (?:iris|the narrator) (?:just )?say in this clip)$/,'narration'],
  [/^(?:where (?:are we|am i) in the (?:film|video)|what scene (?:are we|am i) on (?:right )?now)$/,'where are we'],
  [/^(?:what are we about to see|what scene is next|what comes next in the (?:film|video))$/,'next scene'],
  [/^(?:what is the (?:writing|essay) question|what (?:can|should) i (?:put|write) in my journal|what should i be writing down|how do i start my notes|what (?:am i|are we) supposed to write about|what should i write for this (?:part|scene))$/,'what can i write'],
  [/^what (?:can|should) i write down about that$/,'what can i write about that'],
  [/^(?:what is the point of this scene|what should i pay attention to here)$/,'why does this matter'],
  [/^what are the limits here$/,'what can this prove'],
  [/^(?:what (?:do|did) (?:the|these|those) (?:two |2 )?(?:numbers|figures|percentages) (?:on (?:the )?screen|(?:in|on) this (?:chart|graph|table)|here) (?:mean|show|tell us)|(?:what are|explain|talk me through) (?:the|these|those) (?:two |2 )?(?:numbers|figures|percentages) on (?:the )?screen)$/,'what do these numbers mean'],
  [/^(?:what do (?:pfs and os|os and pfs) (?:stand for|mean)|how is pfs different from os)$/,'pfs vs os'],
  [/^(?:what (?:are|do)|explain) 16\.5(?: months)? (?:and|vs|versus) 8\.2(?: months)?(?: mean)?$/,'16.5 and 8.2'],
  [/^(?:what (?:are|do)|explain) 0\.036 (?:and|vs|versus) 0\.025(?: mean)?$/,'0.036'],
  [/^(?:what (?:are|do)|explain) 54\.8(?:%| percent)? (?:and|vs|versus) 44\.2(?:%| percent)(?: mean)?$/,'54.8% and 44.2%'],
  [/^did (?:this|the) t cell (?:photo|picture|image|micrograph) come from (?:the (?:study|trial)|keynote)$/,'is this photo from the study'],
  [/^did (?:everyone|everybody) (?:get|gain) (?:8\.3|eight point three) (?:extra )?months$/,'did everyone gain 8.3 months'],
  [/^(?:where (?:did|does) (?:the |that )?(?:eight point three months|(?:8\.3|eight point three) month difference) come from|how did (?:they|you) get (?:8\.3|eight point three) months)$/,'8.3 months'],
  [/^(?:where (?:did|does) (?:the |that )?(?:ten point six percentage points|(?:10\.6|ten point six) percentage point difference) come from|how did (?:they|you) get (?:10\.6|ten point six) percentage points)$/,'10.6 percentage points'],
  [/^(?:what did the planned analysis show|how does 0\.036 compare (?:to|with) 0\.025)$/,'did the planned test pass'],
  [/^(?:does (?:this|that) mean (?:the )?(?:two |both )?groups were equal|does inconclusive mean the same)$/,'were the groups equal'],
  [/^why was the median missing$/,'why is the median missing'],
  [/^does surviving for (?:five|5) years mean a cure$/,'does five year survival mean a cure']
]
const spokenValues={'sixteen point five':'16.5','eight point two':'8.2','eight point three':'8.3',
  'zero point zero three six':'0.036','zero point zero two five':'0.025','ten point six':'10.6',
  'fifty four point eight':'54.8','forty four point two':'44.2'}
function conversational(q,live){
  if(live.essay&&/^what (?:can|should|do) i write (?:during|for|in) this (?:writing )?break$/.test(q))return 'what can i write'
  if(/^what is (?:my|the) (?:first (?:writing prompt|essay question)|essay 1 question)$/.test(q))return 'essay 1'
  if(live.clip==='primer-cell'&&/^did this (?:picture|photo|image|micrograph) come from (?:the (?:trial|study)|keynote)$/.test(q))return 'is this photo from the study'
  if(q==='what was the planned cutoff'){
    if(live.clip.startsWith('reading-'))return 'did the planned test pass'
    if(live.clip.startsWith('optics-'))return 'glass limit'
  }
  const mapped=spokenTurns.find(([pattern])=>pattern.test(q))
  if(mapped)return mapped[1]
  const value=q.match(/^(?:what (?:is|was)|explain|what does) (.+?)( months| percent| percentage points)?(?: mean)?$/)
  if(value){
    const number=Object.hasOwn(spokenValues,value[1])?spokenValues[value[1]]:value[1]
    if(['54.8','44.2'].includes(number)&&value[2]===' percent')return number+'%'
    if(number!==value[1]&&(!value[2]||value[2]===' months'&&['16.5','8.2','8.3'].includes(number)||value[2]===' percentage points'&&number==='10.6'))return number
  }
  const prior=/\b(?:that|those)\b/.test(q)&&!/\b(?:on (?:the )?screen|here)\b/.test(q)
  if(/^(?:explain what (?:this|that) means|what did you mean by that|say that|what was that about)$/.test(q))return prior?'what does that mean':'what does this mean'
  if(/^(?:what makes (?:this|that) important|why is (?:this|that) so important|why are you showing me (?:this|that))$/.test(q))return prior?'why does that matter':'why does this matter'
  if(/^(?:what (?:can t|cannot) (?:we|i) (?:conclude|know) from (?:this|that)|what is still uncertain about (?:this|that)|what are the limits of (?:this|that) conclusion)$/.test(q))return prior?'what can that prove':'what can this prove'
  if(/^(?:what (?:does|did) (?:that|this) (?:figure|number|result) mean|(?:what do|what did|what are|what were|explain|how do i read) (?:the|these|those) (?:two |2 )?(?:numbers|figures|percentages)(?: mean| show| tell us| telling us| again)?)$/.test(q))return prior?'what do those numbers mean':'what do these numbers mean'
  if(/^(?:where (?:did you get|did|are)|what is the source (?:of|for)|who reported|can i check) (?:(?:that|this) (?:figure|number)|(?:those|these|the) (?:figures|numbers))(?: on (?:the )?screen)?(?: come from| from)?$/.test(q))return prior?'where did those numbers come from':'where did these numbers come from'
  if(/^(?:(?:how (?:can|do) (?:we|i) (?:check|know)|where can i (?:find the source for|read about|check the evidence for)|do you have a source for|what was the source for|(?:can i see|give me|show me) the (?:references|sources) for|what supports|what evidence is there for) (?:this|that)|which paper is (?:this|that) from|what evidence backs (?:this|that) up|what is (?:this|that) based on|where did (?:this|that) information come from)$/.test(q))return prior?'where did that come from':'where is this from'
  return q
}

// Short directions for the study player only. The guide has no access to
// journal entries or control state and never acts on behalf of a visitor.
const playerHelp=[
  [/^(?:what (?:is|does) (?:(?:the|this) )?now watching(?: (?:mean|do|show|screen|view))?|why (?:is there a picture|do i see a picture) instead of my essay|where is my notebook|where did my essay go|how (?:do|can) i (?:get back|return) to now watching)$/,'Now watching','On four screens, the MacBook follows each scene until a writing break. Write now opens the topic early. Follow Iris returns from a page you picked. In a single view, choose Write.'],
  [/^(?:what (?:does write now (?:mean|do)|happens if i (?:press|click|choose) write now)|(?:how (?:do|can) i|can i) (?:start writing (?:now|early)|write (?:now|while i watch|before the (?:first )?break)|take notes while i watch))$/,'Write while you watch','In the four-screen view, Write now opens the topic shown beside it. In a single view, choose Write and select an essay. You can keep watching as you write or choose Pause.'],
  [/^(?:what is the difference between the two timers|what (?:is (?:the |this |that )?(?:timer counting down to|countdown for)|does (?:the|this) countdown mean)|how long (?:until|before) (?:my|the) (?:first|next) writing break|when (?:is|does) (?:my|the) (?:first|next) writing break(?: start)?|how much (?:time do i have (?:left )?to write|writing time do i have left))$/,'Two countdowns','With breaks on, the Now watching countdown shows how much film remains before the next writing break. During the break, the writing timer shows how much time is left before the film continues or ends.'],
  [/^(?:(?:how (?:do|can) i|can i) (?:(?:turn off|disable|skip) (?:the )?(?:writing breaks|writing timer)|stop (?:the )?writing breaks)|(?:can i|how do i) watch (?:the film )?without (?:writing )?breaks|what does (?:no breaks|continuous film) mean)$/,'Continuous film','Choose No breaks above the notebook to watch continuously. If you change to No breaks during a writing break, that break ends. You can still choose an essay and write.'],
  [/^(?:why did (?:the timer|i) (?:get|go back to|jump back to|reset to) (?:15|fifteen) seconds(?: back)?|what if i (?:am|m) still (?:writing|typing) when (?:the timer|time) runs out)$/,'Finishing a sentence','If you keep typing on the page following Iris during a running break, an edit in the last 15 seconds restores 15 seconds. A page you selected manually stays open as the film moves on.'],
  [/^(?:what happens when (?:the )?(?:writing timer|writing break) (?:ends|runs out|hits zero)|can i (?:keep|finish) writing after (?:the )?(?:film|break) ends)$/,'After a writing break','The film continues when the break ends. The last break takes you to the end of the film. You can still select an essay and keep writing.'],
  [/^(?:(?:can i|how (?:do|can) i) (?:walk around(?: (?:the room|in (?:3 ?d|three d)))?|(?:see|explore|enter) the room(?: in (?:3 ?d|three d))?|walk in (?:3 ?d|three d))|what does walk in (?:3 ?d|three d) (?:do|mean)|does the (?:film|writing timer) keep (?:playing|running) while i walk(?: around)?|how do i return from the walk)$/,'Walk in 3D','In the Mac app, choose Walk in 3D when available or press Command E. The journal pauses and saves before the walk opens. In the room, choose Back to journal or press Command E to return.'],
  [/^(?:what is the difference between check and detail|what is the (?:check|detail) tab(?: for)?|what (?:does (?:the )?(?:check|detail)(?: tab| button)? (?:mean|do)|do (?:the )?check (?:and detail|detail and sources)(?: tabs| buttons)? (?:do|mean|show)))$/,'Reading the figures','On a clinical essay scene, Check shows how the reported figures fit together. Detail adds context and a limit. Sources opens the list of reports and references.'],
  [/^(?:how (?:do|can) i (?:ask (?:(?:you|iris) )?(?:a question|out loud|aloud)|(?:talk|speak) to iris|ask iris|type a question)|can i (?:type instead|ask by voice|use my voice))$/,'Ask Iris','In Ask Iris, type your question and press Return. For voice in the Mac app, use the microphone button or Command D when available. Choose Send when you finish.'],
  [/^(?:does the (?:film|video|timer) (?:pause|stop) (?:when|while) i (?:ask a question|talk to iris|speak to iris)|why did the (?:film|video) (?:pause|stop) when i (?:spoke|asked a question))$/,'Speaking with Iris','In the Mac app, a voice question holds the film and any writing timer in place while Iris listens and replies. Typing a question lets the film keep playing.'],
  [/^how (?:do|can) i (?:stop recording|(?:send|cancel) (?:a|my) voice question)$/,'Voice questions','While Iris is listening, choose Send to ask your question. Choose Cancel or press Escape to discard it.'],
  [/^(?:how (?:do|can) i|can i) (?:hear (?:your|the last|that) answer again|listen to (?:an|the|your) answer)$/,'Listen again','In the Mac app, the speaker button beside the reply says “Listen to this answer”. For an earlier answer, first ask the question again.'],
  [/^how (?:do|can) i (?:pause (?:this|the) (?:film|video)|stop the film for a moment)$/,'Playback','Choose Pause by the film or in the notebook. Choose Play to resume. In the Mac app, Command P also switches between play and pause.'],
  [/^(?:(?:how (?:do|can) i|can i) (?:go back one scene|skip to another scene|replay this scene)|where is the scene list)$/,'Find a scene','Choose Scenes by the film, then choose the scene you want to replay. The left and right arrows beside Play go back or forward one scene.'],
  [/^(?:how (?:do|can) i|can i) (?:hide|show|turn on|turn off) (?:the )?(?:subtitles|captions)$/,'Captions','Use the captions button by the film to show or hide the spoken words.'],
  [/^(?:where can i (?:find|see)|how (?:do|can) i (?:open|check)) the (?:references|sources)$/,'Check a source','Under Sources in the scene notes, choose a title to open it in your browser. You can also ask “Sources” for links to the current scene’s evidence.'],
  [/^(?:what (?:does follow iris (?:mean|do)|is follow iris)|why didn t the essay change|how do i replay (?:a|this) topic)$/,'Stay with an essay','Choosing an essay or typing as a topic changes can keep that page open. Follow Iris returns the notebook to the film’s topic. Replay topic plays the selected essay’s scene again.'],
  [/^(?:how (?:do|can) i (?:get more (?:writing time|time to write)|skip the writing break|(?:stop|pause|hold) the (?:writing )?timer|change the writing time)|can i (?:have|get|add) (?:one more|another|an extra) minute)$/,'Writing time','Choose the writing time above the notebook. During a break, use the plus button for one more minute or Hold timer to pause the countdown. Continue ends the break.'],
  [/^(?:where are my notes saved|how (?:do|can) i (?:open an earlier journal|save my (?:notes|writing)))$/,'Your journal','In the Mac app, use the Journal menu to save, open an earlier journal or show its files in Finder. The preview does not save your writing.'],
  [/^(?:where are the pictures|how (?:do|can) i (?:use this app|see the pictures|open the notebook|get back to the film))$/,'Find your way','In a single view, choose Write, Ask Iris or Pictures. In the Mac app, the Study menu takes you to the film, notebook, guide or pictures.']
]

// Whole-question patterns keep unrelated queries out of the published
// numbers. Generic requests follow only a clinical figure in context.
const numberTopics=[
  ['split',/^(?:what (?:share|percentage|fraction) (?:of (?:participants|people|the trial|the study) )?(?:was|were) (?:assigned to )?(?:each|in each) group|how (?:did (?:you|they) (?:get|calculate|work out)|do i (?:get|calculate)) (?:the (?:original |starting )?(?:group )?percentages|49\.8%?(?: and 50\.2%?)?|50\.2%?)|why (?:wasn t|isn t) (?:it|the split) exactly (?:half|50 50))$/],
  ['ci',/^(?:(?:what (?:is|are)|explain|define) (?:a |the |an )?(?:95(?:%| percent) )?(?:confidence intervals?|c is?|ci)|what (?:does|do) (?:a |the |these |those )?(?:95(?:%| percent) )?(?:confidence intervals?|ci) mean|what does 95(?:%| percent) (?:confidence )?(?:mean|refer to)(?: here)?|do the intervals (?:show|cover) 95(?:%| percent) of people)$/],
  ['intervals',/^(?:where do (?:the |those |these )?(?:error bars|intervals|horizontal lines) come from|what (?:do|are) (?:the |these |those )?(?:two )?(?:(?:confidence )?intervals|error bars|horizontal lines)(?: mean| show| for)?|why (?:are there|do i see) two (?:ranges|intervals)|can i subtract the (?:confidence )?intervals|what are the (?:95(?:%| percent) )?confidence intervals for (?:pfs|the medians))$/],
  ['precision',/^(?:why (?:are|do|did) (?:there |the |those |these |you |they )?(?:two |different |the )?(?:decimals?|p values?|thresholds?|digits|decimal places|numbers|values)(?: (?:different|change|differ|changed|rounded|here|in the (?:paper|film|report|abstract)))?(?: (?:here|in the (?:paper|film|report|abstract)))?|why (?:round|are they rounded|did (?:you|they) round (?:it|them|the numbers)|does the (?:film|paper|abstract) (?:round (?:it|them)|use fewer digits))|(?:what (?:is|was|are|were)|show(?: me)?|explain) (?:the )?(?:exact|unrounded|full precision) (?:p values?|values?|numbers?|threshold|cutoff)|(?:what (?:is|are)|why|explain) (?:0?\.0359|0?\.0246)(?: (?:and|versus|vs) 0?\.0246)?|does rounding (?:change|affect) (?:it|anything|the result|the conclusion))$/],
  ['pvalue',/^(?:(?:what is|explain|define|what exactly is) (?:a |the )?p value|what (?:does|do) (?:the |this |a )?p values? (?:tell (?:us|me)|measure|mean)(?: here)?|is (?:that|the p value|0\.036) the (?:probability|chance) (?:that )?(?:they re right|it s true|the conclusion is true))$/],
  ['meaning',/^(?:why (?:does|did) (?:the |that |this )?(?:cutoff|threshold|rule) matter|what does (?:prespecified|pre specified|set in advance|significance threshold) mean|why (?:can t|cannot|didn t) (?:we|they|you) (?:just )?(?:change|move|raise) the (?:cutoff|threshold|rule)|why (?:set|fix) (?:a|the) (?:cutoff|rule|threshold) (?:first|in advance|beforehand))$/],
  ['points',/^(?:why (?:do (?:you|we) (?:say|use) )?percentage points(?: instead of (?:percent|percentages))?|(?:what is|explain) (?:a |the )?percentage point|what (?:is|was) the (?:absolute )?(?:gap|difference) at (?:five|5) years)$/],
  ['switched',/^(?:why (?:divide by |use |is (?:it|the denominator) )?154(?: (?:instead of|and not) 307)?|how (?:do|did) (?:i|we|they|you) (?:get|reach|calculate|work out) (?:the )?(?:62(?:%| percent)?|96(?: of 154)?|crossover rate|effective crossover rate)|where (?:do|does|did) (?:the )?(?:62(?:%| percent)?|96|57 and 39) come from|what (?:do|does) (?:57 and 39|62(?:%| percent)?) mean)$/],
  ['dates',/^(?:why (?:does )?one (?:paper|report) (?:say|says|show|shows|count|counts) 93 (?:and|but) (?:the other|another|the next)(?: one)?(?: says?| shows?| counts?)? 96|why (?:did )?(?:the )?(?:count |number |total )?(?:change |go )?(?:from )?93 (?:to|and|then|or|vs|versus) 96|(?:what is the difference between|compare|explain) 93 (?:and|with|versus) 96|why (?:did )?(?:the )?crossover (?:rate|count) change)$/],
  ['repeat',/^(?:why (?:is|was) (?:it|this|that|the (?:later|last|third|2025) (?:analysis|paper|report)) (?:called )?exploratory|what does (?:exploratory|post hoc) mean(?: here)?|why (?:can t|cannot|doesn t|didn t) (?:the )?(?:new|later|last|third|2025) (?:report|results?|analysis|paper) (?:replace|change|override) (?:the )?(?:planned|original|first|earlier) (?:test|result|analysis|comparison))$/],
  ['later',/^(?:why (?:is|was) (?:there )?(?:a|the) median (?:available |reported |known )?(?:now|later)|what changed (?:with|about) the median|how (?:did|could) (?:the median|it) (?:go|change) from not reached to 77\.5(?: months)?|why (?:did|does) (?:the |a )?median (?:appear|change)(?: later)?|why (?:can t|cannot) (?:you|we|i) (?:use|subtract) zero)$/]
]
function namedFigure(input,live,last){
  // Match the two panels by the visible essay, independent of a prior answer.
  if(last.clip==='reading-2'&&/^what (?:are|do) those (?:two )?ranges(?: mean| show)?$/.test(input))return 'intervals'
  if(live.essay?.record===1){
    const stage=live.essay.stage
    const tab=input.match(/^(?:what (?:does|is in|is on)|what do (?:these|the) (?:two )?numbers (?:in|on)|where do the numbers on|read|explain) (?:the )?(check|detail) (?:tab|panel)(?: show| mean| come from)?$/)
    if(tab?.[1]==='check')return ['tally','difference','precision','points','bound'][stage]
    if(tab?.[1]==='detail')return ['split','intervals','precision','switched','later'][stage]
    if(stage===0&&/^(?:what (?:do|are) (?:the )?(?:49\.8(?:%| percent)? and 50\.2(?:%| percent)|two starting percentages)(?: mean)?|explain the two starting percentages)$/.test(input))return 'split'
    if(stage===1&&/^what (?:are|do) (?:the|these) (?:two )?(?:ranges|horizontal lines)(?: mean| show)?$/.test(input))return 'intervals'
    if(stage===1&&/^how did (?:you|they) get the (?:8\.3|eight point three) months$/.test(input))return 'difference'
    if(stage===2&&/^(?:why (?:is the film showing|does the film use) fewer digits|why are the numbers on (?:the )?screen different|explain the extra decimal places|what do (?:the )?0\.0359 and 0\.0246 mean)$/.test(input))return 'precision'
    if(stage===3&&/^(?:what do (?:57 and 39|fifty seven and thirty nine) add up to|how did (?:you|they) get (?:96 out of 154|ninety six out of a hundred and fifty four))$/.test(input))return 'switched'
    if(stage===3&&/^why did the count go from ninety three to ninety six$/.test(input))return 'dates'
    if(stage===4&&/^what (?:does not reached mean here|is the one result that changed)$/.test(input))return 'later'
  }
  if(/^(?:show(?: me)? (?:the |your )?(?:math|maths|work|arithmetic|calculation|numbers behind (?:this|that))|check (?:the |those |these )?(?:math|figures|numbers|arithmetic)|how (?:do|did) (?:you|we|they) (?:get|compute|calculate|check|work out) (?:this|that|that number|that result|it|the result|the difference)|(?:what is|explain) the (?:calculation|arithmetic))(?: here)?$/.test(input)){
    const s=/\b(?:that|it|those)\b/.test(input)?last:live
    if(s?.essay?.record===1)return ['tally','difference','precision','points','bound'][s.essay.stage]
  }
  const key=numberTopics.find(([,pattern])=>pattern.test(input))?.[0]
  if(key==='precision'&&/\b(?:numbers|values)\b/.test(input)&&!/(?:p values|unrounded|exact|precision)/.test(input)&&last.clip!=='reading-3')return
  if(key==='intervals'&&/\b(?:horizontal lines|error bars)\b/.test(input)&&last.clip!=='reading-2')return
  return key
}

export function answer(data,clip,query,previousClip=null){
  const rows=Array.isArray(data?.sections)?data.sections:[]
  const clinical=data?.clinical===true
  const get=id=>rows.find(s=>s.clip===id)
  const live=get(clip),last=get(previousClip)||live
  const out=(s,heading,text,refs=s?.refs||[])=>({
    clip:s?.clip||'',heading,text:display(text),
    refs:[...new Set(refs.filter(id=>typeof id==='string'&&Object.hasOwn(data?.sources||{},id)))]
  })
  const no=()=>out(live,'Ask about the film',clinical
    ?'I can explain this film’s scenes, evidence and writing prompts. Try “What is PFS?” or “Where did that come from?” I can’t give personal advice or instructions for lab work.'
    :'I can explain a scene, its sources or the writing question. I can’t give personal advice or instructions for lab work. Try “What am I seeing?” or “What can I conclude?”',[])
  if(!live)return out(rows[0],'Choose a scene','Select a scene in the film to connect the question to its notes.',[])
  // Restore the complete film's semantic part numbers only for subject routing.
  // All scene, clock and part lookups below use the local edition's coordinates.
  const subjectPart=clinical?live.part+5:live.part
  const input=typeof query==='string'&&query.length<=420?normal(query):''
  if(!input)return no()
  const figure=namedFigure(input,live,last)
  if(figure&&data.figures&&Object.hasOwn(data.figures,figure)){
    const f=data.figures[figure],s=get(f?.clip)
    if(s&&s.essay?.record===1&&f.refs.every(id=>s.refs.includes(id)&&Object.hasOwn(data.sources,id)))
      return out(s,f.heading,f.text,f.refs)
  }
  const help=playerHelp.find(([pattern])=>pattern.test(input))
  if(help)return out(live,help[1],help[2],[])
  const q=conversational(clinical?clinicalWording(input):input,live)
  const essays=clinical?rows.filter(s=>s.essay?.record===1):null
  const groupRange=s=>{
    const part=clinical?data.parts[s.part]:data.parts.find(p=>p.i===s.part)
    const set=rows.filter(r=>r.part===s.part),entry=set[0],end=set.at(-1).end
    if(part)return out(entry,part.name,'This part runs from '+time(entry.start)+' to '+time(end)+' across '+set.length+' scenes.',entry.refs)
  }
  if(clinical){
    const record=data.records[1]
    if(/^(?:what (?:are the (?:parts|two parts)|is the structure)|how many parts(?: are there)?|how long is each part|what is this (?:film|replay) about)$/.test(q)){
      const points=data.parts.map(p=>time(p.start)+' · '+p.name)
      return out(live,'Two parts',points.join('\n')+'\nThe film ends at '+time(data.total)+'.',[])
    }
    if(/^(?:how many (?:essays|chapters|stages|writing prompts)(?: are there)?|what (?:are the (?:essays|essay prompts|writing prompts|five (?:essays|stages|chapters)|two sets of questions)|do a and b mean|does b mean)|why (?:b|b0|does it start (?:at|with) (?:b0|zero|0)))$/.test(q))
      return out(live,'Essay prompts',essays.length+' essay prompts cover '+record+'. The chapter labels run from B0 to B'+essays.at(-1).essay.stage+'. Essay 1 is B0.',[])
    if(/^(?:(?:which|what) (?:essay|chapter|stage)(?: number)? (?:is this|(?:am i|are we) (?:on|at|in))(?: (?:right )?now)?|what is (?:my |the )?(?:current )?(?:essay|chapter|stage) number)$/.test(q)){
      if(!live.essay)return out(live,'Before the essays','The first essay, B0, starts at '+time(essays[0].start)+'. '+essays[0].question,essays[0].refs)
      return out(live,'Essay B'+live.essay.stage,'Essay '+(essays.indexOf(live)+1)+' of '+essays.length+'. '+live.question,live.refs)
    }
    const part=q.match(/^(?:(?:when|where|how long|what) (?:is|was|does) )?(?:the )?(previous|next|this|current) part(?: start| begin| end| last)?$/)
    if(part){
      const step={previous:live.part-1,next:live.part+1,this:live.part,current:live.part}[part[1]]
      const s=rows.find(r=>r.part===step)
      return s?groupRange(s):out(live,step<0?'First part':'Final part',step<0?'There is no earlier part in this film.':'There is no later part in this film.',[])
    }
    const direction=q.match(/^(?:(?:when|what|where) (?:is|was|does) )?(?:the )?(previous|next) (chapter|stage|essay|question)(?: start| begin| end)?$/)
    if(direction){
      const back=direction[1]==='previous'
      const set=essays.filter(s=>back?s.i<live.i:s.i>live.i)
      const target=back?set.at(-1):set[0]
      if(!target)return out(live,'Essay prompts',back?'There is no earlier essay in this film.':'There are no further essays in this film.',[])
      const tag='Essay B'+target.essay.stage
      if(direction[2]==='essay'&&!/^(?:when|where) /.test(q))return out(target,tag,target.prompt)
      return out(target,tag,time(target.start)+' – '+time(target.end)+' · '+target.question)
    }
    if(/^(?:are (?:these|they|those) (?:two (?:different )?|the same |different )?(?:medicines?|drugs?)|what are the two (?:names|medicines)|(?:what is|explain) the difference between (?:the two (?:names|medicines)|pembrolizumab and keytruda|keytruda and pembrolizumab)|is this the same medicine)$/.test(q)){
      const s=get('primer-name')
      return out(s,s.title,s.look)
    }
    if(/^(?:why (?:are there|do we have) (?:3|three) (?:papers|reports)|what is the difference between the (?:three|3) (?:papers|reports))$/.test(q)){
      const s=get('reading-5')
      return out(s,'Three reports on one trial',s.why,s.refs)
    }
    const date=q.match(/^when was (?:the )?(first|earlier|second|planned|third|later|follow up) (?:paper|report|analysis)(?: published)?$/)
    const paper=q.match(/^when was (this|that|it)(?: paper| report| analysis)? published$/)
    if(date||paper){
      const key=date&&(['first','earlier'].includes(date[1])?2:['planned','second'].includes(date[1])?3:4)
      const s=date?get('reading-'+key):paper[1]==='this'?live:last
      const ref=({'reading-1':'oncology-08','reading-2':'oncology-08','reading-3':'oncology-02','reading-4':'oncology-03'})[s.clip]
      const r=ref&&data.sources[ref]
      return r?out(s,'Publication date',r.publisher+' · '+r.title+'\n'+r.locator,[ref]):no()
    }
    if(/^(?:what (?:is|was) the (?:main |original )?(?:clinical|reading|study|trial) question|what (?:is|was) the original question|what (?:did|does) the reading ask)$/.test(q)){
      const s=get('reading-0')
      return out(s,'The reading question',s.question+' '+s.look)
    }
  }
  const mode=Object.keys(turns).find(k=>turns[k].test(q))
  if(mode==='help')return out(live,'Start with this scene','Try “What am I seeing?”, “Why does this matter?” or “What can I write?” You can also ask about a named topic, an essay label or a time in the film.',[])
  if(/^(?:how long is (?:this|the) (?:film|movie|video)|film length|how many (?:scenes|sections) are there)$/.test(q))
    return out(live,'The whole film',rows.length+' scenes run for '+time(data.total)+' in all. This scene starts at '+time(live.start)+'.',[])
  if(/^(?:how many essays(?: are there)?|what are the essays|what do a and b mean|what are the two sets of questions)$/.test(q)){
    const groups=data.records.flatMap((name,i)=>{
      const set=rows.filter(s=>s.essay?.record===i)
      return set.length?[(i?'B':'A')+'0 to '+(i?'B':'A')+set.at(-1).essay.stage+' cover '+name+'.']:[]
    })
    return out(live,'Essay prompts',groups.join(' '),[])
  }
  const id=(name,kind)=>{
    let n=noun(name)
    if(kind==='time'&&!current.test(n)&&!previous.test(n)&&!next.test(n))n=n.replace(/ (?:part|scene|section|clip)$/,'')
    if(clinical)n=n.replace(/^(?:chapter|stage) (b[0-4])$/,'$1')
    if(current.test(n))return live
    if(recapPrior.test(n))return last
    let m=n.match(/^(?:scene|clip|section) (?:number )?(\d{1,2})$/)
    if(m)return rows[+m[1]-1]
    m=n.match(/^part (\d{1,2})$/)
    if(m)return rows.find(s=>s.part===+m[1]-1)
    m=n.match(/^(?:at |time )?(\d{1,2}):([0-5]\d)(?:\.(\d{1,3}))?$/)
    if(m){
      const t=60000*m[1]+1000*m[2]+Number((m[3]||'').padEnd(3,'0'))
      return rows.find(s=>s.start<=t&&t<s.end)||(t===data.total?rows.at(-1):undefined)
    }
    m=n.match(/^essay (?:number )?(\d{1,2})$/)
    if(m)return clinical?essays[+m[1]-1]:rows.find(s=>s.essay&&s.essay.record*5+s.essay.stage+1===+m[1])
    m=n.match(/^(?:(?:essay|prompt|card) )?([ab]) ?([0-4])$/)
    if(m&&(n!=='a2'&&n!=='a 2'||kind==='write'))return rows.find(s=>s.essay?.record===+(m[1]==='b')&&s.essay.stage===+m[2])
    m=n.match(/^(?:(ivacaftor|archive|keynote|clinical|trial) )?(stage|chapter) ([0-4]|zero|one|two|three|four)$/)
    if(m){
      const book=m[1]?+!['archive','ivacaftor'].includes(m[1]):m[2]==='chapter'||subjectPart>=5?1:0
      const number=Number.isNaN(+m[3])?['zero','one','two','three','four'].indexOf(m[3]):+m[3]
      return rows.find(s=>s.essay?.record===book&&s.essay.stage===number)
    }
    if(clinical&&clinicalNames.has(n))return get(clinicalNames.get(n))
    if(n==='median')return get('reading-2')
    if(/^(?:medians|median survival|median os|median overall survival)$/.test(n))return ['reading-3','reading-4'].includes(live.clip)?live:get(n==='medians'?'reading-2':'reading-3')
    if(/^(?:medicine|drug|name of (?:the|this) (?:drug|medicine)|brand name|generic name)$/.test(n))return subjectPart===4&&live.clip!=='intro-study'?get('archive-1'):get('primer-name')||get('reading-1')
    if(n==='this study'||n==='this trial')return subjectPart===6?live:get('reading-0')
    if(/^(?:image|picture|photo|diagram|drawing|illustration)$/.test(n))return live
    if(/^(?:percentage points|difference between percent and percentage points|difference between percentage points and percent)$/.test(n))return live.clip==='reading-4'?live:get('optics-4')
    const mapped=get(aliases.get(n))
    if(mapped)return mapped
    const section=rows.find(s=>[s.title,s.question,s.clip,s.prompt].some(v=>v&&noun(normal(v))===n))
    if(section)return section
    const part=data.parts.find(p=>noun(normal(p.name))===n)
    return part&&rows.find(s=>clinical?s.start===part.start:s.part===part.i)
  }
  if(/^(?:(?:(?:what is|explain) the )?difference between )?(?:pfs (?:and|vs|versus|or) os|os (?:and|vs|versus|or) pfs|progression free survival and overall survival)$|^(?:how (?:are pfs and os different|does pfs differ from os)|are pfs and os the same)$/.test(q)){
    const a=get('reading-2'),b=get('reading-3')
    if(!a||!b)return no()
    const clock=a.look.split(/\. /)[1]
    return out(live===b?b:a,'Two different clocks','PFS means progression-free survival. '+clock+'. OS means overall survival. '+first(b.look),[...a.refs,...b.refs])
  }
  if((clinical||live.part===6)&&/^(?:is this (?:still )?the same (?:study|trial)|are (?:they|these) the same (?:study|trial))$/.test(q)){
    const s=get('reading-4')
    if(s)return out(s,'One trial, several reports',s.limit)
  }
  if(/^(?:is this the same medicine|are (?:they|these) the same medicine)$/.test(q)&&['primer-name','archive-1'].includes(live.clip))return out(live,live.title,live.look)
  if(/^(?:(?:what is|explain) the difference between the two medicines|are (?:they|these) the same (?:medicine|study)|is (?:this|it) the same (?:medicine|study|trial)|are (?:ivacaftor and pembrolizumab|pembrolizumab and ivacaftor) the same(?: medicine)?|what are the two medicines)$/.test(q)){
    const a=get('archive-1'),b=get('primer-name')
    if(!a||!b)return no()
    return out(get('intro-study')||b,'Two different medicines',first(a.look)+' '+first(b.look).replace('this study','KEYNOTE-177')+' '+b.look.split(/\. /)[1]+'.',[...a.refs,...b.refs])
  }
  if(/^(?:why are there two dates|why (?:does it say )?2023 and 2025)$/.test(q)){
    const s=get('reading-4'),report=data.sources['oncology-03']
    if(s&&report?.locator)return out(s,'Follow-up and publication',first(s.why)+' The report appears in the '+report.locator.split(' · ')[0]+'.')
  }
  const clarify=[
    ['reading-2',/^(?:did everyone (?:gain|get) 8\.3 (?:extra )?months|does everyone get 8\.3 extra months|did each person live 8\.3 months longer)$/],
    ['reading-3',/^(?:were (?:both|the) groups (?:the same|equal)|does (?:this|that) mean (?:there was no difference|the groups were the same)|what does (?:median )?not reached mean|why is the median missing)$/],
    ['reading-4',/^(?:how many people is (?:that|54\.8%|44\.2%)|are (?:these|those) exact counts|did the later report replace the earlier test)$/]
  ].find(([,pattern])=>pattern.test(q))
  if(clarify){
    const item=get(clarify[0])
    return item?out(item,'What the figures can tell us',item.limit):no()
  }
  const explicit=direct.find(([,pattern])=>pattern.test(q))
  let name=q,kind=mode,scene
  if(/^(?:what is (?:my |the )?)?(?:next|previous) (?:essay|writing prompt|essay prompt)$/.test(q)){
    const back=q.includes('previous')
    const set=rows.filter(s=>s.essay&&(back?s.i<live.i:s.i>live.i))
    scene=back?set.at(-1):set[0]
    if(!scene)return out(live,'Essay prompts',back?'There is no earlier essay in this film.':'There are no further essays in this film.',[])
    kind='write'
  }else if(mode)scene=(follow.test(q)||clinical&&/^(?:what are the limits|what are the sources|what can i conclude|what are the numbers)$/.test(q))&&!/\b(?:this|here|now|current)\b/.test(q)?last:live
  else if(explicit){
    name=explicit[0]
    if(name==='reading-1'&&live.clip==='primer-group')name='primer-group'
    if(q==='did it pass'&&(clinical||last.clip==='reading-3'))name='reading-3'
    if((q==='did the test pass'||q==='why did the test fail')&&subjectPart===1)name='optics-5'
    scene=get(name)
  }else if(/^(?:which|what) (?:medicine|drug) (?:is this|was studied|did (?:they|the researchers) study|are we (?:talking|reading|learning) about)$/.test(q)){
    name='medicine';scene=id(name)
  }else if(!previous.test(q)&&!next.test(q)){
    const relation=q.match(/^(?:what (?:did we see|happened|was|came|comes|happens) )?(?:just |right )?(before|after) (.+)$/)
    if(relation){
      const other=id(relation[2])
      if(!other)return no()
      const direction=relation[1]==='before'?-1:1
      const target=rows[rows.indexOf(other)+direction]
      return target?out(target,target.title,time(target.start)+' · '+target.look):out(other,direction<0?'First scene':'Final scene',other.look)
    }
    scene=id(q)
    if(!scene)for(const [key,pattern] of questions){
      const hit=q.match(pattern)
      if(!hit)continue
      const target=hit.slice(1).find(Boolean)
      const resolved=id(target,key)
      if(!resolved&&!previous.test(target)&&!next.test(target))continue
      name=target;kind=key;scene=resolved;break
    }
  }
  if(!scene&&(previous.test(name)||next.test(name))){
    const offset=previous.test(name)?-1:1
    const base=/\b(?:that|it)\b/.test(q)?last:live
    scene=rows[rows.indexOf(base)+offset]
    if(!scene)return out(base,offset<0?'First scene':'Final scene',offset<0?'The film begins here. '+base.look:'The film ends with this scene. '+base.limit)
    kind=kind||'adjacent'
  }
  if(!scene)return no()
  const s=scene,k=s.clip,topic=noun(name),title=s.title.replace(/^\d+ · /,'')
  const say=(text,heading=title,refs=s.refs)=>out(s,heading,text,refs)
  if(kind==='time'&&(/\bpart\b/.test(name)||clinical&&/^(?:the )?(?:clinical reading|reading|trial reading|medicine lesson|introduction|primer|clinical trial|trial|keynote)$/.test(name))){
    const range=groupRange(s)
    if(range)return range
  }
  const range='Scene '+(s.i+1)+' runs from '+time(s.start)+' to '+time(s.end)+' ('+(s.end-s.start)/1000+' seconds).'
  if(kind==='time'&&s.essay&&/\b(?:stage|chapter)\b/.test(name))return say(range,'Essay '+(s.essay.record?'B':'A')+s.essay.stage+' · '+title)
  if(kind==='time'||/^\d+:/.test(name)||/^at \d+:/.test(name))return say(short(range,s.look))
  if(kind==='adjacent')return say(time(s.start)+' · '+s.look)
  if(kind==='question')return say(s.question||short(s.look,s.why),s.question?'The question':title)
  if(kind==='source'){
    const lead=k==='primer-cell'?'oncology-23':k==='primer-history'?'oncology-24':/\b(?:numbers|figures|data)\b/.test(q)&&s.refs.includes('optics-01')?'optics-01':s.refs[0]
    const refs=[...new Set([lead,...s.refs])].filter(r=>Object.hasOwn(data.sources,r))
    const citation=refs.slice(0,2).map(r=>data.sources[r]).map(r=>r.publisher+' · '+r.title)
    if(!citation.length)return no()
    return say(citation.join('\n').length<300?citation.join('\n'):citation[0],'Sources for this scene',refs)
  }
  if(kind==='write'||(!kind||kind==='term')&&/^(?:essay |prompt |[ab][0-4]$)/.test(topic)&&s.essay){
    const tag=s.essay?'Essay '+(s.essay.record?'B':'A')+s.essay.stage:'A question for your notes'
    if(s.prompt)return say(s.prompt,tag)
    return say((s.question||s.title)+' '+s.limit,'A starting point for notes')
  }
  if(kind==='spoken'||/^what (?:do|did) the dots (?:show|mean)$/.test(q)){
    const words=data.cues.filter(c=>c.section===s.i).map(c=>c.line.replace(/\s+/g,' ')).join(' ')
    return say(words||s.look,'Narration · '+title)
  }
  if(kind==='why')return say(s.why,'Why it matters')
  if(kind==='limit')return say(s.limit,'What this can establish')
  if((kind==='what'||kind==='recap')&&k!=='reading-3')return say(short(s.look,s.why))
  if(k==='reading-2'&&/\b(?:pfs|progression free survival)\b/.test(topic))return say(topic.includes('median')?s.why:s.look,'PFS · Progression-free survival')
  if(k==='reading-3'&&/^(?:os|overall survival)$/.test(topic))return say(first(s.look),'OS · Overall survival')
  if(k==='reading-3'&&/\bmedians?\b/.test(topic))return say(short(s.why,s.limit))
  if(k==='reading-3'&&topic==='inconclusive')return say(s.limit)
  if(k==='reading-3')return say(s.look.split(/\. /)[1]+'. '+s.why.split(/\. /).slice(0,2).join('. ')+'. '+s.limit.split(/\. /)[1]+'.')
  if(k==='primer-cell'&&/\b(?:whose|from|published|took)\b/.test(q))return say(s.look.split(/\. /)[2]+'. '+s.why)
  if(k==='primer-history'&&/\bnobel|allison\b/.test(q))return say(s.why)
  if(k==='visit-arm'&&q==='is the robot real')return say(s.limit)
  if(/^(?:api|run id|id|request id|nominal|adme|binding|metastatic|median|checkpoint inhibitor|monoclonal antibody|antibody|crossover|cross over|msih|dmmr|msih (?:and|or) dmmr)$/.test(topic)||q.startsWith('how many people crossed')||q.startsWith('how many people switched'))return say(s.why)
  if(k==='visit-arm')return say(short(s.look,s.limit))
  return say(short(s.look,s.why))
}
