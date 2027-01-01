// Additional whole questions shared by the tour, medicine lesson and reading.
// The caller supplies the visible text. Never complete a fragment with a guess.
const prompts={
  recap:/^(?:what just happened|what did (?:we|i) just (?:read|see|watch|hear|learn)|(?:explain|summari[sz]e) what (?:i|we) just (?:read|saw|heard)|recap(?: this)?|(?:give me|can i get) a recap|how would you sum (?:it|this) up|what is the big picture)$/,
  now:/^(?:what (?:does (?:this|it|that) mean|are we looking at|is on the screen|is this part about)|explain (?:this|that)(?: more simply)?)$/,
  numbers:/^(?:what (?:did (?:we|they) find out|are (?:those|these) (?:numbers|percentages)|do (?:these|the|those) (?:two )?(?:numbers|percentages|figures)(?: on (?:the )?screen)? (?:mean|tell us|show)|did (?:this|the|the later) (?:paper|study|reports?|authors) (?:say|show|report|tell us|find))|remind me what we are comparing)$/,
  write:/^(?:what (?:can|do|should|could) i (?:write|put|include)(?: down(?: here)?| here| about(?: this| here)?| (?:in|as) (?:my |a )?(?:notebook|notes|essay|conclusion))?|what should my notes focus on|(?:what is|give me) a (?:good )?(?:question|prompt|idea) for (?:my essay|this chapter|my notes)|help me (?:take notes|with (?:my )?notes)|can i (?:have|get) an idea for my notes)$/,
  limit:/^(?:what (?:can (?:i|we) (?:say|tell|learn) (?:about|from) this|can t i say here|does this prove|should i remember|(?:was|is) the (?:main |key )?takeaway(?: here| from this trial)?|is the (?:main point|conclusion))|what (?:do we|can we) know so far)$/,
  source:/^(?:where (?:did (?:you get (?:that number|those numbers|those figures)|(?:those figures|this|this information|that) come from)|does that come from|is this from|can i look this up)|which source did that come from|is this real data|which of those is measured)$/,
  why:/^(?:why (?:are we reading this|does it matter|is this important)|what is the point of this part)$/
}
export function readingPrompt(q){
  const text=q.toLowerCase().replace(/what['’]s\b/g,'what is').replace(/[?.,!'’]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/,'')
    .replace(/^what i (should|can|could) /,'what $1 i ')
    .replace(/ (?:in plain english|in simple words)$/,'')
  return Object.keys(prompts).find(k=>prompts[k].test(text))
}

const earlier=/^(?:why (?:did )?(?:the )?(?:previous|last|prior) (?:scene|view|step|chapter|picture)(?: matter)?|(?:what (?:was|happened (?:in|during))|explain|recap) (?:the )?(?:previous|last|prior) (?:scene|view|step|chapter|picture)|what did i just miss)$/
export const previousPrompt=q=>earlier.test(q)
