// The client's follow-up rules and the server matcher must agree about
// the words after “Iris”. Keep the transcript itself for display and apply
// the server's scope gate to both the original and the normalized wording.
export function guideQuestion(question){
  return question.normalize('NFKC').trim().replace(/[‘’ʼ]/g,"'")
    .replace(/^(?:(?:hi|hey|hello|ok(?:ay)?)[\s,.:;!?—–-]+)?iris[\s,.:;!?—–-]+(?=\p{L})/iu,'')
    .replace(/^(?:please[, ]+)?(?:(?:can|could|would) you )?(?:please )?tell me (?=(?:what|which|who|why|where|when|how)\b)/i,'')
    .replace(/^(what|who|when|where|why|how)(?:'| )?s\b/i,'$1 is')
    .replace(/\ba[. ]+p[. ]+i\b/gi,'API')
    .replace(/\b(?:micro phone|mic)\b/gi,'microphone')
    .replace(/\bvee\b/gi,'V').replace(/\besc\b/gi,'Escape')
    .replace(/\bnineteen[ -](seventy|eighty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\b/gi,
      (_,decade,unit)=>String(({seventy:1970,eighty:1980,ninety:1990})[decade.toLowerCase()]+
        ['','one','two','three','four','five','six','seven','eight','nine'].indexOf(unit?.toLowerCase()||'')))
    .replace(/(?:[, ]+please)(?=[?!. ]*$)/i,'')
}
