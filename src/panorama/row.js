// Number screens from the left, starting at one. Keep the lead viewport
// straight ahead for aiming even when the row has two middle displays.
export const leadScreen = count => Math.ceil(count / 2)

export function rowRole(index, count) {
  const slot = index - leadScreen(count)
  if (!slot) return 'center'
  const side = slot < 0 ? 'left' : 'right'
  return side + (Math.abs(slot) === 1 ? '' : Math.abs(slot))
}

export function screenIndex(role, count) {
  const middle = leadScreen(count)
  if (role === 'center') return middle
  const match = typeof role === 'string' && /^(left|right)([1-9]\d*)?$/.exec(role)
  if (!match || match[2] === '1') return null
  const offset = Number(match[2] || 1)
  const index = middle + (match[1] === 'left' ? -offset : offset)
  return Number.isSafeInteger(index) && index >= 1 && index <= count ? index : null
}

export function displayLayout(query) {
  const session = query.get('session') || ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(session)) return
  if (query.has('pano')) {
    const role = query.get('pano')
    if (['center','left','right','below'].includes(role)) return {role, session}
    return
  }
  const screens = Number(query.get('screens')), screen = Number(query.get('screen'))
  if (!Number.isSafeInteger(screens) || screens < 2 ||
      !Number.isSafeInteger(screen) || screen < 1 || screen > screens) return
  return {role:rowRole(screen,screens), session, screens, screen}
}
