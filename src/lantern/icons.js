export const shapes={
  play:'<path fill="currentColor" d="M5 4q0-3 3-1l13 8q2 1 0 3L8 22q-3 1-3-2z"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q7 8 0 16"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  settings:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.8"/><path stroke-width="3.4" d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  book:'<path d="M5 3h14v18H5q-2 0-2-2V6q0-3 2-3zM3 19q0-2 3-2h13M8 3v14m3-10h4m-4 4h2"/>'
}
export const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>'
const art=[
'<path fill="#63402b" d="M22 26Q-2 20 7 11Q19 4 24 23Z"/><path fill="#72ad52" d="M21 25Q20 2 37 6Q43 20 21 25Z"/><path fill="#99587b" d="M20 18C10 18 6 30 20 38Q35 29 26 20Z"/><path d="M14 23l7 2m-7 3 7 2" stroke="#f5b8a0"/>',
'<path fill="#689b44" d="M27 15Q29 1 39 5Q39 15 27 15Z"/><path fill="#cd603b" d="M4 34Q11 32 13 23C17 6 35 6 34 19Q33 35 4 34Z"/><path stroke="#ffb966" d="M18 22Q20 15 26 15m-10 12 1 0"/>',
'<path fill="#398058" d="M16 18 9 7 18 11 20 2 24 10 32 5 27 18Z"/><rect fill="#ffb32b" x="10" y="14" width="21" height="24" rx="10"/><path stroke="#c46e1d" d="m11 23 13 13m-9-20 15 15m-1-8-13 13m9-20-15 15"/>',
'<circle fill="#985534" cx="18" cy="22" r="14"/><path d="M16 10q-8 4-8 12" stroke="#d39151"/><circle fill="#c88242" cx="26" cy="25" r="12"/><circle fill="#fff9dc" cx="26" cy="25" r="9"/>',
'<path fill="#519fa2" d="M4 22Q14 6 29 19L38 12 36 29 28 24Q13 37 4 22Z"/><circle fill="#153d39" cx="12" cy="20" r="2"/>',
'<path fill="#ffab8e" d="M15 35 3 18Q4 2 20 6Q37 2 38 18L26 35Z"/><path stroke="#cc7352" d="M20 31 11 12m11 19 7-19m-8 18V9"/>'
]
export const produce=i=>'<svg class="produce" viewBox="0 0 42 42" fill="none" stroke="#633e2a" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+art[i]+'</svg>'
