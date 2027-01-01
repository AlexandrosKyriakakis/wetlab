// A public, retrospective introduction. This is intentionally independent
// of the timed clinical record. The reference lists never contain a draft.
export const primerTitle='The medicine in KEYNOTE-177'
export const cellURL='/references/oncology/healthy-t-cell.jpg'
export const refs=(...ids)=>ids.map(n=>'oncology-'+String(n).padStart(2,'0'))
export const primer=[
  {
    id:'name',tag:'The name',seat:0,
    title:'Why does one medicine have two names?',
    lines:[
      'The medicine in this study is pembrolizumab.',
      'You may also see the brand name Keytruda.',
      'These are two names for the same medicine.',
      'It is a type of immunotherapy that acts on the immune system.'
    ],
    note:'Pembrolizumab is a monoclonal antibody, a protein that recognises a specific target. Its target is a protein called PD-1 on immune cells. You may see the US brand name Keytruda or the generic name pembrolizumab.',
    limit:'A medicine’s name identifies the subject of a paper. It cannot tell you what happened to the people in the study.',
    ask:'What is pembrolizumab?',sources:refs(18,21,25,26,8)
  },
  {
    id:'cell',tag:'The cell',seat:1,
    title:'What can this picture tell us?',
    lines:[
      'Look at the folded surface of this T cell.',
      'A T cell is a white blood cell that helps defend the body.',
      'This electron micrograph came from a healthy donor.',
      'It shows the surface of one cell.',
      'It cannot show whether a treatment worked.'
    ],
    note:'The National Institute of Allergy and Infectious Diseases published this scanning electron micrograph of a human T lymphocyte. The image is separate from KEYNOTE-177.',
    limit:'The source does not identify individual checkpoint proteins here. The next view uses a diagram to explain their roles.',
    ask:'What is a T cell?',sources:refs(19,20,23)
  },
  {
    id:'signal',tag:'The signal',seat:2,
    title:'Why can the immune response slow down?',
    lines:[
      'Immune checkpoints help protect healthy tissue.',
      'Here, P D one is a protein on a T cell.',
      'Its partner, P D L one, can appear on another cell, including a cancer cell.',
      'When they meet, the signal can slow the T cell response.'
    ],
    note:'The diagram shows one possible interaction. There are other checkpoint proteins. The shapes represent roles and have no molecular scale.',
    limit:'The diagram cannot tell you which proteins were present in any particular person’s tumour.',
    ask:'What is the difference between PD-1 and PD-L1?',sources:refs(19,20)
  },
  {
    id:'target',tag:'The target',seat:2,
    title:'Where does the medicine act?',
    lines:[
      'Pembrolizumab binds to P D one on the T cell.',
      'That can interrupt the signal we just saw.',
      'This helps explain how an immune response against cancer can continue.',
      'Immune effects can also harm healthy tissue.'
    ],
    note:'The medicine is called a checkpoint inhibitor because it blocks an interaction that can dampen an immune response. The drawing uses a symbol for an antibody.',
    limit:'A mechanism explains why an effect is possible. Only clinical evidence can tell us what happened in the study groups.',
    ask:'How does pembrolizumab work?',sources:refs(19,25,26)
  },
  {
    id:'history',tag:'The history',seat:1,
    title:'Where did the checkpoint idea come from?',
    lines:[
      'In 1992, Tasuku Honjo discovered P D one.',
      'Later work clarified its role in the immune response.',
      'Historical animal findings helped motivate research in people.',
      'That history concerns a general idea.',
      'The colorectal cancer trial asked a more specific question.'
    ],
    note:'The 2018 Nobel Prize in Physiology or Medicine recognised James Allison and Tasuku Honjo for discoveries about inhibiting negative immune regulation. The press release distinguishes Allison’s work on CTLA-4 from Honjo’s work on PD-1.',
    limit:'The prize recognised discoveries about immune regulation. For this medicine’s effects in the trial group, we need the KEYNOTE-177 results published in 2020.',
    ask:'Who discovered PD-1?',sources:refs(24,8)
  },
  {
    id:'group',tag:'The group',seat:1,
    title:'Who was in KEYNOTE-177?',
    lines:[
      'The researchers studied 307 people with metastatic colorectal cancer.',
      'Their cancers had at least one of the two features shown here.',
      'These features describe the study group.',
      'P D one is the target of the medicine.',
      'That distinction matters when you read the results.'
    ],
    note:'MSI-H means high microsatellite instability. dMMR means deficient mismatch repair. The trial concerned people with these tumour features who had not previously received systemic treatment for metastatic disease.',
    limit:'The group comparison cannot tell you how an individual will respond or establish a cure. The next question is what the researchers measured over time.',
    ask:'How is PD-1 different from MSI-H and dMMR?',sources:refs(1,6,8,13,14,22,25)
  }
]
export const spokenText=t=>t.replaceAll('P D L one','PD-L1').replaceAll('P D one','PD-1')
const reply=(index,body,ids=primer[index].sources)=>({title:primer[index].tag,body,refs:ids})
export function conceptReply(input){
  if(typeof input!=='string'||!input.trim()||input.length>420)return
  // Accept whole questions. Never infer a treatment request from keywords.
  const q=input.normalize('NFKC').trim().toLowerCase()
    .replace(/what(?:['’])s\b/g,'what is')
    .replace(/\b(?:p\s*d\s*[‐‑–—.-]?\s*l[ ‐‑–—.-]?(?:1|one))\b/g,'pdl1')
    .replace(/\bp\s*d\s*[‐‑–—.-]?\s*(?:1|one)\b/g,'pd1')
    .replace(/\bm\s*s\s*i[ ‐‑–—.-]?(?:h|high)\b/g,'msih')
    .replace(/\bd\s*m\s*m\s*r\b/g,'dmmr')
    .replace(/\bkey[ -]?note[ -]?177\b/g,'keynote')
    .replace(/\bt[ -](cells?|lymphocytes?)\b/g,'t $1')
    .replace(/[,?!.'’‐‑–—-]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:hey |hi )?(?:iris )?(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:tell me |help me understand )?/,'')
    .replace(/ (?:please|iris)$/,'')
  const subject=q.replace(/^(?:what do you mean by |what (?:is|are|does|do) |explain |define |what about |about |the meaning of )/,'')
    .replace(/^(?:the |a |an |this )?(?:word |term |phrase )?/,'')
    .replace(/(?: (?:mean|stand for|in plain english|in simple terms|in simple words|in this trial|in this study|here|again))+$/,'')
  if(/^(?:pembrolizumab|keytruda|pembro|pembrolizumab and keytruda|keytruda and pembrolizumab|checkpoint (?:drug|medicine))$/.test(subject)||
    /^(?:(?:which|what) (?:medicine|drug|antibody) (?:was studied|is this|are we (?:reading|learning|talking) about|was used in (?:this trial|keynote)|did (?:they|the trial) study)|(?:are|is) (?:keytruda (?:and )?pembrolizumab|pembrolizumab (?:and )?keytruda)(?: the same(?: (?:drug|medicine|thing))?)?|what is (?:the )?(?:brand|generic) name (?:for|of) (?:pembrolizumab|keytruda))$/.test(q))
    return reply(0,'Pembrolizumab is the medicine studied in KEYNOTE-177. Keytruda is its brand name. It is a monoclonal antibody, a protein that recognises a particular target. In this case the target is PD-1 on an immune cell.',refs(1,18,21,25))
  if(/^(?:t cells?|t lymphocytes?)$/.test(subject)||/^(?:what does a t cell do|what do t cells do|whose (?:t )?cell is (?:shown|this)|is this (?:t )?cell from the trial)$/.test(q))
    return reply(1,'A T cell is a type of white blood cell involved in immune defence. Some T cells can recognise and kill cancer cells. The blue teaching image shows a healthy donor’s T cell, separate from the trial.')
  if(/^(?:pd1|pdl1|immune checkpoints?|checkpoint proteins?|checkpoint|(?:difference between )?(?:pd1 (?:and|vs) pdl1|pdl1 (?:and|vs) pd1))$/.test(subject)||
    /^(?:how (?:is pd1 different from pdl1|does (?:an immune checkpoint|pd1|pdl1) work)|what happens when pd1 (?:and pdl1 meet|binds to pdl1))$/.test(q))
    return reply(2,'PD-1 is a checkpoint protein on T cells. PD-L1 is a partner protein on some other cells, including certain cancer cells. When they bind, the signal can slow a T cell response. Checkpoints help protect healthy tissue.')
  if(/^(?:immunotherapy|immune checkpoint inhibitors?|checkpoint inhibitors?|monoclonal antibod(?:y|ies)|antibod(?:y|ies)|target of (?:the medicine|pembrolizumab|keytruda))$/.test(subject)||
    /^(?:how (?:does (?:pembrolizumab|keytruda|this (?:medicine|drug)|immunotherapy|a checkpoint inhibitor)|do (?:antibodies|checkpoint inhibitors)) work|what (?:does|can) (?:pembrolizumab|keytruda|this medicine|the drug) (?:bind to|target|do|block)|is (?:pembrolizumab|keytruda) (?:an antibody|an immunotherapy|chemotherapy)|where does (?:the medicine|pembrolizumab|keytruda) act)$/.test(q))
    return reply(3,'Immunotherapy helps the immune system fight cancer. Pembrolizumab is a monoclonal antibody that binds to PD-1 on T cells. It can interrupt a signal that suppresses an immune response. This can also affect healthy tissues. The trial asked what happened in people.',refs(18,19,21,25,26))
  if(/^(?:who discovered pd1|when was pd1 discovered|who (?:is|was) tasuku honjo|where did (?:the )?checkpoint (?:idea|concept) come from|what (?:did|was) the 2018 nobel prize (?:recognise|recognize|for))$/.test(q))
    return reply(4,'Tasuku Honjo discovered PD-1 in 1992. He and James Allison shared the 2018 Nobel Prize in Physiology or Medicine for discoveries about immune regulation. This history explains the idea behind checkpoint treatment. The clinical study is the source for the group results.')
  if(/^(?:how is pd1 different from (?:msih|dmmr)(?: and dmmr)?|is pd1 (?:the same as )?(?:msih|dmmr)|(?:what is )?the difference between pd1 and (?:msih|dmmr)(?: and dmmr)?|what is a biomarker|why (?:msih|dmmr)|what is the difference between a target and a biomarker)$/.test(q))
    return reply(5,'A biomarker is a measurable feature that gives information about a disease. PD-1 is the protein the medicine binds to. MSI-H and dMMR describe tumour features linked to faulty DNA repair. Here those features identify the study population. They cannot guarantee an outcome for an individual.')
}

export function viewReply(input,step){
  const part=primer[step]
  if(!part||typeof input!=='string'||input.length>420)return
  const q=input.toLowerCase().trim().replace(/['’]s\b/g,' is')
    .replace(/[,?!.'’]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:hey |hi )?(?:iris )?(?:please )?(?:(?:can|could|would) you )?(?:tell me )?/,'')
    .replace(/ (?:please|iris)$/,'')
  if(/^(?:what (?:is (?:this|happening|on screen|the point)|am i (?:looking at|seeing)|do i see|does this (?:show|mean))|explain (?:this|the|this (?:part|slide|picture|view|image|diagram)|the (?:slide|picture|view|image|diagram))|why (?:is this here|this (?:view|stage)))(?: right now| now| here)?$/.test(q))
    return {title:part.title,body:part.note,refs:part.sources}
  if(/^(?:what (?:are the limits|is missing|does this prove|can this tell (?:us|me)|can(?:not| t) (?:this|it) (?:show|tell (?:us|me))|can i (?:say|claim|conclude|write))|what about (?:the )?limits|is this proof|does this prove (?:a |the )?cure)$/.test(q))
    return {title:'What this view can establish',body:part.limit,refs:part.sources}
  if(/^(?:source|sources|references|where (?:does|did) (?:this|the image|the picture|the diagram|these numbers) come from|what (?:is the source|are the sources))$/.test(q))
    return {title:'Sources for this view',body:part.note,refs:part.sources}
}
