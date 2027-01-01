import {
 createElement, House, Map, Move3d, LocateFixed, Layers, PanelRight, ArrowUpRight, ArrowUp, ArrowRight, ArrowLeft, ChevronRight, ChevronLeft, ChevronDown, ChevronUp, CornerDownLeft, CircleHelp, Info, NotebookTabs, LibraryBig, Monitor, Maximize, Minimize, Search, Eye, EyeOff, Focus, MousePointer2, Ruler, Move, MapPin, Orbit, Sparkles, AudioLines, Volume2, VolumeX, Settings2, Ellipsis, CirclePause, Pause, Play, RotateCcw, Share, Square, X, Menu, Plus, Minus, List, Gauge, Copy, Download, Check, Radio, CircleDot, History, Scan, Terminal, FlaskConical, Activity, BookOpen, ChartNoAxesCombined, FileText, CodeXml, Box, Clock, Cpu, Droplets, Waves, Glasses, ScanLine, Shapes, PersonStanding, Footprints, PackageOpen, Hand, Mouse, ArrowDown, NotebookText, Layers3, Navigation, PencilRuler, BookMarked, CheckCheck, Aperture, Telescope, GitBranch, ChartSpline, EllipsisVertical, Package, DoorOpen, Crosshair, SlidersHorizontal, Lightbulb, PanelBottomClose, PanelBottomOpen, ZoomIn, ZoomOut, GalleryHorizontalEnd, ListChecks, PictureInPicture2, Mic
} from 'lucide'
const icons={House, Map, Move3d, LocateFixed, Layers, PanelRight, ArrowUpRight, ArrowUp, ArrowRight, ArrowLeft, ChevronRight, ChevronLeft, ChevronDown, ChevronUp, CornerDownLeft, CircleHelp, Info, NotebookTabs, LibraryBig, Monitor, Maximize, Minimize, Search, Eye, EyeOff, Focus, MousePointer2, Ruler, Move, MapPin, Orbit, Sparkles, AudioLines, Volume2, VolumeX, Settings2, Ellipsis, CirclePause, Pause, Play, RotateCcw, Share, Square, X, Menu, Plus, Minus, List, Gauge, Copy, Download, Check, Radio, CircleDot, History, Scan, Terminal, FlaskConical, Activity, BookOpen, ChartNoAxesCombined, FileText, CodeXml, Box, Clock, Cpu, Droplets, Waves, Glasses, ScanLine, Shapes, PersonStanding, Footprints, PackageOpen, Hand, Mouse, ArrowDown, NotebookText, Layers3, Navigation, PencilRuler, BookMarked, CheckCheck, Aperture, Telescope, GitBranch, ChartSpline, EllipsisVertical, Package, DoorOpen, Crosshair, SlidersHorizontal, Lightbulb, PanelBottomClose, PanelBottomOpen, ZoomIn, ZoomOut, GalleryHorizontalEnd, ListChecks, PictureInPicture2, Mic}
export const $=s=>document.querySelector(s)
export const $$=s=>[...document.querySelectorAll(s)]
export function icon(name,size=17){return createElement(icons[name],{width:size,height:size,'stroke-width':1.7,'aria-hidden':'true'}).outerHTML}
export const esc=t=>String(t??'').replace(/[<>"'&]/g,k=>'&#'+k.charCodeAt(0)+';')
export const btn=(act,ic,title,cls='',size=17)=>'<button data-do="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" class="iBtn '+cls+'">'+icon(ic,size)+'</button>'
export const sources=ids=>'<button class="linkBtn" data-src="'+ids.join(',')+'">'+icon('BookOpen',15)+' Sources '+icon('ArrowUpRight',14)+'</button>'
export const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export const api=async(path,data)=>{
  const response=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  const obj=await response.json()
  if(!response.ok)throw Object.assign(Error(obj.error||'Unable to reach the local service'),{status:response.status})
  return obj
}
export const brand='<svg role="img" aria-label="Moneta" width="32" height="32" viewBox="0 0 36 36"><g stroke="currentColor" fill="none" stroke-width="3.9" stroke-linecap="round"><path d="M4 23 14 6M10 30 24 6M22 30 32 13"/></g></svg>'
export const iris='<svg width="26" height="26" viewBox="-16 -16 32 32" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.25">'+Array.from({length:7},(_,i)=>'<ellipse rx="6" ry="13" transform="rotate('+i*180/7+')"/>').join('')+'</g></svg>'
export const modeIcons={optics:'Aperture',water:'Waves',density:'Droplets',archive:'BookMarked'}
export const modeSub={optics:'Historical readings',water:'Calculated spectrum',density:'Equal volumes',archive:'Published evidence'}
export function download(data,name,type='application/json'){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
