/* Original, minimal troop marks. All paths share a 32x32 canvas. */
(function(root){
 const units={
 4:{name:'Light infantry',color:'#5C8644',path:'M7 4 Q31 16 7 28 L12 16 Z M4 16 H27 M22 11 L27 16 L22 21'},
 6:{name:'Regular infantry',color:'#687C96',path:'M5 4 L9 5 L25 21 M4 5 L5 9 L21 25 M19 27 L27 19 M5 27 L9 23 M5 21 L11 27 M27 5 L23 5 L7 21 M27 5 L27 9 L11 25'},
 8:{name:'Heavy infantry',color:'#767676',path:'M10 28 L21 8 M22 4 L27 7 L28 12 Q22 18 15 13 L19 7 Z M6 24 L12 28'},
 10:{name:'Cavalry',color:'#A16739',path:'M7 27 H24 L22 19 Q25 16 25 12 L22 7 L23 3 L17 6 L12 5 L11 11 L5 17 L7 20 L12 19 L16 15 L14 22 Z M19 11 H20'},
 12:{name:'Monster',color:'#8055B2',path:'M8 25 Q4 21 10 17 Q16 10 22 17 Q28 21 24 25 Q21 28 16 25 Q11 28 8 25 Z M8 12 Q3 10 5 6 Q9 3 11 8 Q12 12 8 12 Z M14 10 Q10 7 12 3 Q16 1 18 5 Q18 9 14 10 Z M21 12 Q18 9 20 5 Q24 3 26 7 Q26 11 21 12 Z'},
 20:{name:'Legendary',color:'#B58A28',path:'M4 9 L10 15 L16 5 L22 15 L28 9 L24 25 H8 Z M9 21 H23'},
 100:{name:'War machine',color:'#A44538',path:'M5 12 L22 5 L26 9 L9 18 Z M11 18 L22 18 M15 18 V24 M25 23 A5 5 0 1 1 15 23 A5 5 0 0 1 25 23 M3 26 H29'}
 };
 function glyph(d){return '<path d="'+units[d].path+'" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'}
 function badge(d){return '<span class="troop-icon" style="background:'+units[d].color+'" aria-hidden="true"><svg viewBox="0 0 32 32">'+glyph(d)+'</svg></span>'}
 function token(d){return '<g transform="translate(-16 -15) scale(.48)" pointer-events="none">'+glyph(d)+'</g>'}
 root.DiceIcons=Object.freeze({units,badge,token,color:d=>units[d].color});
})(globalThis);
