// Datos reutilizados del prototipo Kotlin (nombres, estadísticas, colores, curvas)
export const SHIPS = [
 {id:'valkyrie',name:'VALKYRIE X-09',cls:'Interceptor de Asalto Ligero',top:720,acc:88,han:95,shi:74,boo:86,c1:0x00f0ff,c2:0xff007f,geo:'interceptor'},
 {id:'spectre',name:'SPECTRE V-12',cls:'Caza Fantasma Hiperveloz',top:800,acc:92,han:78,shi:68,boo:96,c1:0xff007f,c2:0x9d00ff,geo:'delta'},
 {id:'titan',name:'TITAN K-88',cls:'Crucero Acorazado Pesado',top:700,acc:79,han:82,shi:99,boo:88,c1:0xffb800,c2:0xff3d00,geo:'cruiser'},
 {id:'viper',name:'NEON VIPER S-4',cls:'Prototipo Experimental Twin-Hull',top:760,acc:98,han:90,shi:72,boo:91,c1:0x00ff9d,c2:0x00e5ff,geo:'twin'},
 {id:'solaris',name:'OMEGA SOLARIS',cls:'Hipernave de Élite Galáctica',top:790,acc:94,han:92,shi:90,boo:95,c1:0xb388ff,c2:0x00f0ff,geo:'orbital'},
];
export const PILOTS = [
 {id:'nyx',call:'NYX VALKYRIE',name:'Cmdr. Nyx Vane',spec:'Sincronización Neural de Curva',spd:6,acc:5,han:10,boo:6,col:'#00f0ff'},
 {id:'kael',call:'KAEL ZERO',name:'Kael Drake',spec:'Sobrecarga de Postquemador',spd:10,acc:8,han:4,boo:9,col:'#ff007f'},
 {id:'lyra',call:'LYRA SYNTH',name:'Dra. Lyra Korr',spec:'Armonización de Impulso',spd:5,acc:11,han:8,boo:8,col:'#00ff9d'},
 {id:'vex',call:'VEX PHANTOM',name:'Vex Ryu',spec:'Dominio Gravitacional Total',spd:8,acc:8,han:8,boo:8,col:'#ffb800'},
];
// curves: [inicio, fin, curvatura, pendiente]
export const TRACKS = [
 {id:'neotokyo',name:'NEO-TOKYO OVERDRIVE',sub:'Autopista Orbital Megaciudad',diff:'MEDIA',laps:3,grid:0x00f0ff,hor:0xff007f,sky1:0x050512,sky2:0x1a0933,portal:0x00f0ff,scenery:'city',
  curves:[[0,.18,0,.05],[.18,.36,.65,-.15],[.36,.55,-.75,.25],[.55,.78,.45,-.1],[.78,1,-.35,0]]},
 {id:'orion',name:'CINTURÓN DE ORIÓN',sub:'Corredor de Asteroides de Cobalto',diff:'ALTA',laps:3,grid:0xff007f,hor:0x00e5ff,sky1:0x08020f,sky2:0x2b072e,portal:0xff007f,scenery:'asteroids',
  curves:[[0,.15,-.55,.2],[.15,.35,.85,-.3],[.35,.58,-.8,.35],[.58,.82,.7,-.2],[.82,1,0,.1]]},
 {id:'cybercore',name:'NEXUS CYBER-CORE',sub:'Red Cuántica Subterránea',diff:'EXPERTO',laps:3,grid:0x00ff9d,hor:0x7c4dff,sky1:0x020d0a,sky2:0x092922,portal:0x00ff9d,scenery:'core',
  curves:[[0,.2,.9,.1],[.2,.4,-.95,-.25],[.4,.6,.85,.3],[.6,.8,-.85,-.2],[.8,1,.4,0]]},
 {id:'solaris',name:'ANILLO SOLARIS PRIME',sub:'Acelerador Coronal Estelar',diff:'EXTREMA',laps:3,grid:0xffb800,hor:0xff0055,sky1:0x140702,sky2:0x381205,portal:0xffd600,scenery:'star',
  curves:[[0,.22,-.7,.35],[.22,.45,.95,-.4],[.45,.68,-.9,.3],[.68,.88,.95,-.25],[.88,1,-.5,0]]},
];
