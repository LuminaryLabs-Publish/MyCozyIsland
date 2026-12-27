// Small pen marks. Render at the current font size so the strokes stay sharp at any zoom.
const shapes={
  play:'<path fill="currentColor" d="M5 4q0-3 3-1l13 8q2 1 0 3L8 22q-3 1-3-2z"/>',
  sound:'<path fill="#245346" d="M2 9h4l6-5v16l-6-5H2z"/><path d="M16 8q4 4 0 8M19 4q7 8 0 16"/>',
  mute:'<path fill="#245346" d="M2 9h4l6-5v16l-6-5H2z"/><path d="M16 9l6 6m0-6-6 6"/>',
  settings:'<path fill="#2e584b" d="M10 2h4l.4 2.3 2.6 1.1L19 4l2 2-1.1 2.1.8 2L23 11v3l-2.4.4-1.2 2.4 1.3 2-2.4 2.3-2.1-1.4-2 1.1-.4 2h-3.4l-.6-2.4-2.3-.9-1.9 1.3-2.5-2.5L4.5 16l-.9-2L1 13.6V10l2.6-.5.9-2.1-1.2-2.1L6 3l1.9 1.5 1.7-.6Z"/><circle cx="12" cy="12" r="4" fill="#ffedbd"/>',
  close:'<path stroke-width="4" d="m5 5 14 14M19 5 5 19"/>',
  book:'<path fill="#826342" d="M2 5q5-2 10 1 4-3 10-1l1 15q-6-2-11 1-5-3-11-1Z"/><path fill="#fff1c7" d="M2 4q5-2 10 1 4-3 10-1v13q-6-2-10 1-5-3-10-1Z"/><path d="M12 6v12"/><path stroke="#bc6e41" stroke-width="1" d="m5 8 4 .5m-4 2.5 4 .5m6-3 4-1m-4 4 4-1"/>',
  check:'<path stroke-width="4.5" d="m4 13 5 6L21 5"/>',
  penned:'<path stroke-width="2.4" d="M12 21q-6 1-9-5T6 4q6-5 12 1t1 13q-3 3-9 3"/>'
}
export const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>'

// Keep only the illustrations from the concept sheet inside each painted stamp.
// The page, labels, progress, checks and controls are separate live layers.
const illustrations={
  taro:[278,216,133,87,'5% 0,100% 0,100% 87%,89% 94%,62% 100%,40% 98%,33% 92%,8% 95%,0 56%'],
  sweet:[266,306,143,75],pineapple:[281,387,115,88,'0 40%,25% 32%,48% 0,100% 0,100% 75%,68% 81%,55% 100%,0 100%'],
  coconut:[264,471,133,89,'0 17%,39% 12%,59% 0,100% 0,100% 87%,68% 100%,51% 98%,35% 92%,8% 91%'],
  fish:[267,563,132,68],shell:[278,642,104,79,'0 0,100% 0,100% 75%,67% 95%,37% 100%,0 79%'],
  garden:[869,237,200,99],palm:[1123,223,178,108],pier:[860,418,213,105],
  cottage:[1118,405,207,118],beach:[867,603,206,101],
  tower:[1131,585,183,119,'0 52%,34% 18%,45% 0,57% 0,71% 18%,100% 52%,100% 100%,0 100%'],
  flower:[238,72,139,136,'0 32%,19% 14%,50% 1%,63% 0,70% 20%,97% 16%,100% 30%,83% 41%,92% 74%,61% 86%,17% 100%,12% 79%,0 83%'],
  soup:[312,694,391,179,'0 49%,29% 34%,43% 24%,48% 2%,69% 1%,64% 29%,100% 40%,100% 100%,0 100%']
}
export function stamp(name){
  const [x,y,w,h,mask]=illustrations[name]
  const style='aspect-ratio:'+w+'/'+h+';background-size:'+158500/w+'% auto;background-position:'+x*100/(1585-w)+'% '+y*100/(992-h)+'%;'+(mask?'clip-path:polygon('+mask+')':'')
  return '<span class="stamp '+name+'" aria-hidden="true" style="'+style+'"></span>'
}
export const produce=i=>'<span class="produce" aria-hidden="true">'+stamp(['taro','sweet','pineapple','coconut','fish','shell'][i])+'</span>'
