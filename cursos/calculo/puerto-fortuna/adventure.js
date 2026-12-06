'use strict';
(() => {
  const $=id=>document.getElementById(id),P=PortCampaign,E=InventoryGame,A=PortAssessment;
  const money=(n,dec=0)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol',minimumFractionDigits:dec,maximumFractionDigits:dec}).format(n);
  const num=(n,d=0)=>new Intl.NumberFormat('es-CO',{maximumFractionDigits:d}).format(n);
  const KEY='puerto-fortuna-partida-v2',AUDIOKEY='puerto-fortuna-sonido';
  const people={director:{name:'Don Ernesto',role:'Fundador de Atlas Imports',sprite:'director',pitch:145},compras:{name:'Lucía',role:'Compras e importaciones',sprite:'accountant',pitch:235},almacen:{name:'Mara',role:'Jefa de almacén',sprite:'warehouse',pitch:195},ventas:{name:'Leo',role:'Equipo de ventas',sprite:'sales',pitch:180}};
  let state=P.fresh(),saved=null,voice='game',volume=.35,audioCtx=null,sequence=[],page=0,onConversationEnd=null,currentSpeaker='director',typing=null,typeText='',typed=0,toastTimer=null,simTimer=null,pending=null,busy=false,mode='q',openedNotebookFromDesk=false;
  // The radio always starts off, even if it was on during the previous visit.
  let musicEnabled=false,musicVolume=.14,musicAttempt=0,reportFileURL=null;
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{const pref=JSON.parse(localStorage.getItem(AUDIOKEY)||'null');if(pref&&['game','speech','off'].includes(pref.voice)){voice=pref.voice;volume=Math.min(1,Math.max(0,Number(pref.volume)||0));if(Number.isFinite(pref.musicVolume))musicVolume=Math.min(1,Math.max(0,pref.musicVolume));}}catch{}
  try{const candidate=JSON.parse(localStorage.getItem(KEY)||'null');if(candidate?.version===2&&typeof candidate.name==='string'&&candidate.name.length>0&&Number.isInteger(candidate.level)&&candidate.level>=0&&candidate.level<=2&&Number.isFinite(candidate.baseBank)&&candidate.baseBank>0){
    saved={...P.fresh(candidate.name.slice(0,24)),...candidate,history:A.normalize(candidate.history),seen:Array.isArray(candidate.seen)?candidate.seen.filter(x=>['compras','almacen','ventas'].includes(x)):[]};
    if(candidate.last?.result){const checked=P.settle(saved,candidate.last.result.q,candidate.last.result.percent);saved.last=checked.valid?checked:null;if(saved.last){saved.bank=checked.bank;saved.upgrade=checked.upgrade;if(!saved.history.length)saved.history=A.record([],candidate.level,checked);}}
  }}catch{}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{} }
  function sayStatus(text){$('live-status').textContent=text;}
  function initAudio(){if(voice==='off')return;try{if(!audioCtx){const C=window.AudioContext||window.webkitAudioContext;if(C)audioCtx=new C();}if(audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{});}catch{} }
  function updateRadio(){
    const playing=musicEnabled&&!$('background-music').paused&&!document.hidden&&musicVolume>0;
    document.querySelectorAll('[data-radio]').forEach(button=>{
      button.classList.toggle('is-on',musicEnabled);button.classList.toggle('is-playing',playing);
      button.setAttribute('aria-pressed',String(musicEnabled));
      button.setAttribute('aria-label',`${musicEnabled?'Apagar':'Encender'} la radio de la mesita: música Tropico`);
      button.title=musicEnabled?'Apagar la radio':'Escuchar la radio de la mesita';
    });
    $('music-enabled').checked=musicEnabled;
  }
  function setRadio(enabled){musicEnabled=enabled;if(enabled&&musicVolume===0)musicVolume=.14;syncMusic();saveSound();}
  function syncMusic(){
    const music=$('background-music'),attempt=++musicAttempt;music.volume=musicVolume;
    $('music-volume').value=Math.round(musicVolume*100);$('music-volume-label').textContent=Math.round(musicVolume*100)+' %';
    if(!musicEnabled||musicVolume===0||document.hidden){music.pause();updateRadio();$('music-status').textContent=!musicEnabled?'La radio está apagada. Tócala para escuchar Tropico.':musicVolume===0?'Radio encendida con el volumen en cero.':'Radio en pausa mientras estás fuera del juego.';return;}
    updateRadio();
    if(music.paused){$('music-status').textContent='Sintonizando Tropico…';music.play().then(()=>{if(attempt===musicAttempt)updateRadio();}).catch(()=>{if(attempt!==musicAttempt)return;musicEnabled=false;updateRadio();$('music-status').textContent='No se pudo encender la música. Vuelve a tocar la radio.';});}
    else $('music-status').textContent='Tropico · en reproducción';
  }
  function tone(freq,duration=.08,gain=.07,type='triangle',delay=0){if(voice==='off'||!audioCtx||audioCtx.state!=='running')return;try{const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.78,t+duration);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain*volume,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.015);}catch{} }
  function stopSpeech(){try{window.speechSynthesis?.cancel();}catch{} }
  function talkVoice(text,who){if(voice!=='speech')return;try{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){toast('La voz hablada no está disponible. Puedes usar los soniditos del juego.');return;}stopSpeech();const u=new SpeechSynthesisUtterance(text),voices=window.speechSynthesis.getVoices(),es=voices.find(v=>/^es[-_](CO|MX|ES)/i.test(v.lang))||voices.find(v=>/^es/i.test(v.lang));if(es)u.voice=es;u.lang=es?.lang||'es-ES';u.rate=.98;u.pitch=who==='director'?.85:who==='compras'?1.15:1;u.volume=volume;window.speechSynthesis.speak(u);}catch{} }
  function fanfare(stars){initAudio();const notes=stars===3?[523,659,784,1046]:stars===2?[440,554,659]:[300,240,180];notes.forEach((n,i)=>tone(n,.28,.15,'sine',i*.14));}
  function toast(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').classList.add('visible');sayStatus(text);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3600);}
  function current(){return P.contracts[state.level];}
  function updateHUD(){
    $('debrief-button').hidden=!A.canReview(state);
    $('report-button').hidden=!A.canReview(state);
    $('decision-hint').hidden=!A.hintStatus(state).owned;
    $('chapter-label').textContent=`CAPÍTULO ${state.level+1} DE 3`;$('chapter-title').textContent=current().title;
    $('bank-value').textContent=money(state.bank);$('bank-fill').style.width=`${Math.min(100,state.bank/P.GOAL*100)}%`;$('bank-button').classList.toggle('danger',state.bank<6000);
    $('bank-button').setAttribute('aria-label',`Fondo de empresa: ${money(state.bank)}. Meta: ${money(P.GOAL)}. Ver reglas.`);
    $('note-count').textContent=state.seen.length;$('notebook-button').setAttribute('aria-label',`Libreta, ${state.seen.length} de 3 informes reunidos`);
    document.querySelectorAll('[data-office]').forEach(b=>{const office=b.dataset.office,read=state.seen.includes(office);b.classList.toggle('read',read);if(office==='despacho'){b.classList.toggle('ready',state.seen.length===3);b.setAttribute('aria-label','Tu despacho: '+(state.seen.length===3?'puedes decidir':'reúne los tres informes'));}else{const badge=b.querySelector('.office-exclamation')||b.querySelector('span');if(badge)badge.textContent=read?'✓':'!';b.setAttribute('aria-label',`${office==='almacen'?'Almacén':office==='compras'?'Compras':'Ventas'}: ${read?'informe guardado':'novedad por descubrir'}`);}});
    $('desk-hint').textContent=state.bank<=0?'Reabrir la empresa':state.last?'Ver el cierre del contrato':state.seen.length===3?'Firma tu estrategia':'Reúne los tres informes';
    if(state.last)document.querySelectorAll('[data-office="despacho"]').forEach(b=>b.setAttribute('aria-label',state.bank<=0?'Tu despacho: reabrir la empresa':'Tu despacho: revisar el cierre y continuar'));
    $('objective-text').textContent=state.bank<=0?'El fondo llegó a cero. Entra a tu despacho para volver a empezar.':state.completed?'¡Meta lograda! Atlas tiene un gran futuro.':state.last?'Contrato evaluado. Entra a tu despacho para continuar.':state.seen.length===3?'Los tres informes están listos. Te esperan en tu despacho.':`Visita las oficinas con novedades. Informes: ${state.seen.length}/3.`;
    $('renovation-flags').classList.toggle('unlocked',state.upgrade>=2);
    updateHarbor();
  }
  function updateHarbor(){
    const condition=state.bank<=0?'closed':state.last?.delta<0||state.bank<9000?'strained':state.upgrade>0?'thriving':'normal';
    $('game').dataset.condition=condition;$('game').dataset.upgrade=state.upgrade;
    const worn=condition==='strained'||condition==='closed';
    const label=condition==='closed'?'El puerto cerró':worn?'Necesitamos recuperarnos':['Un nuevo comienzo','¡Primeras mejoras!','El puerto se ilumina','¡Una empresa de primera!'][state.upgrade];
    $('harbor-condition-label').textContent=label;$('harbor-condition-icon').textContent=condition==='closed'?'☂':worn?'☁':state.upgrade?'✦':'⚓';
  }
  let cameraOffice='welcome';
  function camera(office=cameraOffice){
    cameraOffice=office;
    const world=$('world'),game=$('game'),focus=({compras:.23,almacen:.52,ventas:.80,despacho:.20})[office];
    const zoom=focus!==undefined,scale=zoom?1.6:1;
    // Pan the selected office into view, including when most of the wide artwork
    // is cropped on a phone. Clamp at the edges so the sea background never ends.
    const limitX=Math.max(0,(world.offsetWidth*scale-game.clientWidth)/2);
    const limitY=Math.max(0,(world.offsetHeight*scale-game.clientHeight)/2);
    const panX=zoom?Math.max(-limitX,Math.min(limitX,(.5-focus)*world.offsetWidth*scale)):0;
    const panY=zoom?Math.max(-limitY,Math.min(limitY,-.07*world.offsetHeight*scale)):0;
    world.style.setProperty('--camera-x',`${panX}px`);
    world.style.setProperty('--camera-y',`${panY}px`);
    world.classList.toggle('zoom',zoom);
  }
  // Rotation, browser toolbar changes and fullscreen all change the framing.
  new ResizeObserver(()=>{
    const world=$('world');
    // An orientation change must reframe immediately; animating from the old
    // viewport would briefly expose an empty strip beside the illustration.
    world.style.transition='none';
    camera();
    world.getBoundingClientRect();
    requestAnimationFrame(()=>world.style.removeProperty('transition'));
  }).observe($('game'));
  function placeMapGuidance(){
    const hud=$('hud'),objective=$('objective');
    if(hud.hidden||objective.hidden)return;
    $('game').style.setProperty('--map-hud-bottom',hud.getBoundingClientRect().bottom+'px');
    $('game').style.setProperty('--map-objective-height',objective.offsetHeight+'px');
  }
  const mapLayoutObserver=new ResizeObserver(placeMapGuidance);
  mapLayoutObserver.observe($('hud'));mapLayoutObserver.observe($('objective'));
  function showMap(){stopTyping();stopSpeech();camera('map');$('game').classList.remove('welcome','cinematic');$('game-logo').hidden=true;$('hud').hidden=false;$('objective').hidden=false;$('harbor-status').hidden=false;$('office-hotspots').hidden=false;$('map-dock').hidden=false;$('dialogue').hidden=true;$('hero-character').hidden=true;$('clue-prop').hidden=true;$('location-title').hidden=true;$('back-map').hidden=true;$('simulation').hidden=true;updateHUD();if(!state.last)state.phase='map';save();}
  function stopTyping(){clearInterval(typing);typing=null;$('hero-character').classList.remove('talking');$('dialogue').classList.remove('typing');}
  function completeText(){stopTyping();$('dialogue-text').textContent=typeText;typed=typeText.length;$('dialogue-next').textContent=page===sequence.length-1?(sequence[page].lastLabel||'Volver al patio'):'Continuar';sayStatus(`${people[currentSpeaker].name}: ${typeText}`);}
  function presentPage(){
    stopTyping();stopSpeech();const item=sequence[page];currentSpeaker=item.who||'director';const npc=people[currentSpeaker];
    $('speaker-name').textContent=npc.name;$('speaker-role').textContent=npc.role;$('speaker-sprite').className=`sprite ${npc.sprite}`;
    $('dialogue-progress').textContent=`${page+1} / ${sequence.length}`;
    typeText=item.text;typed=0;$('dialogue-text').textContent='';$('dialogue-next').textContent='Mostrar todo';
    $('game').classList.toggle('has-clue',!!item.prop);
    $('dialogue-text').scrollTop=0;
    $('clue-prop').hidden=!item.prop;$('expand-clue').hidden=!item.prop;if(item.prop){$('clue-prop').innerHTML=clueHTML(item.prop);$('clue-prop').scrollTop=0;}
    $('dialogue').classList.add('typing');$('hero-character').classList.add('talking');talkVoice(typeText,currentSpeaker);
    if(reduceMotion){completeText();return;}
    typing=setInterval(()=>{typed=Math.min(typeText.length,typed+1);$('dialogue-text').textContent=typeText.slice(0,typed);if(voice==='game'&&typed%3===0&&/[^\s.,!?¡¿]/.test(typeText[typed-1]))tone(npc.pitch+(typed%7)*24,.065,.08,'triangle');if(typed>=typeText.length)completeText();},24);
  }
  function conversation(office,pages,done){
    clearTimeout(toastTimer);$('toast').classList.remove('visible');
    sequence=pages;page=0;onConversationEnd=done;camera(office);$('game').classList.remove('welcome');$('game').classList.add('cinematic');$('game-logo').hidden=true;$('hud').hidden=false;$('objective').hidden=true;$('harbor-status').hidden=true;$('office-hotspots').hidden=true;$('map-dock').hidden=true;$('name-entry').hidden=true;$('dialogue').hidden=false;$('dialogue-bottom').hidden=false;$('hero-character').hidden=false;
    $('location-title').hidden=office==='map';$('back-map').hidden=office==='map';$('location-name').textContent=({compras:'La oficina de compras',almacen:'El almacén de Mara',ventas:'La tienda de Leo',despacho:'Tu nuevo despacho'})[office]||'Bienvenido al puerto';
    presentPage();
  }
  function nextPage(){initAudio();if(typing){completeText();return;}stopSpeech();if(page+1<sequence.length){page++;presentPage();}else{const fn=onConversationEnd;onConversationEnd=null;fn?.();}}
  function chapterIntro(){
    const name=state.name;
    const scripts=[
      [
        {text:`¡Bienvenido a Atlas Imports, ${name}! Soy Ernesto. Importamos audífonos inalámbricos y este pequeño puerto es ahora tu lugar de trabajo.`},
        {text:'Lucía se encarga de importar. Mara guarda la mercancía. Leo conoce a nuestros clientes. Visita sus oficinas: cada uno tiene un informe para ti.'},
        {text:`Tu primer contrato debe dejar al menos ${money(current().target)} de utilidad. Si ganas más, el sobrante irá a nuestro fondo; si ganas menos, tendremos que cubrir la diferencia.`},
        {text:`Empezamos con ${money(P.START)}. Nuestro sueño es reunir ${money(P.GOAL)} en tres contratos. Y si diriges bien… ¡nuestro pequeño puerto volverá a brillar!`,lastLabel:'Conocer a mi equipo'}
      ],
      [
        {text:`¡Hay novedades, ${name}! Un nuevo cliente nos encargó cafeteras. Lucía consiguió descuentos por volumen, pero Mara tiene algo que decir sobre el espacio.`},
        {text:'Mira los avisos sobre las oficinas. Los datos cambiaron: vuelve a hablar con los tres equipos antes de decidir. Un descuento solo sirve si realmente conviene.'},
        {text:`La meta de este contrato es ${money(current().target)}. Conservas el fondo que construiste y las mejoras que ganaste.`,lastLabel:'Revisar las novedades'}
      ],
      [
        {text:`Último contrato, ${name}: accesorios de tecnología. Esta vez el barco tarda 12 días. Nuestros clientes seguirán comprando mientras viene en camino.`},
        {text:'Ahora deberás decidir cuánto importar y cuándo pedir de nuevo. Si esperas a que no quede nada, el negocio puede quedarse sin productos.'},
        {text:`Tu equipo tiene las nuevas cifras. La meta es ${money(current().target)} de utilidad. ¡Vamos por el gran futuro de Atlas!`,lastLabel:'Hablar con el equipo'}
      ]
    ];
    updateHUD();conversation('map',scripts[state.level],showMap);
  }
  function officeScript(office){
    const s=current().scenario,l=state.level;
    if(office==='compras'){
      const pages=[{who:office,text:l===0?'¡Hola, jefatura! Soy Lucía. Mi equipo hace los pedidos y los trámites. Tú decides el tamaño del lote; nosotros nos encargamos de traerlo.':l===1?'¡Llegó una oferta del proveedor! Importaremos cafeteras. Estos son los nuevos precios; conviene hacer las cuentas antes de aceptar.':'¡Atención al calendario! Entre transporte y aduana, cada embarque de accesorios tarda 12 días en llegar.'},
        {who:office,text:`Cada pedido cuesta ${money(s.K)} en aduana y trámites, sin importar cuántas unidades traiga. Ese costo se repite cada vez que importamos.`,prop:'compras'}];
      if(l===1)pages.push({who:office,text:'Cada cafetera cuesta $25. Desde 1.500 unidades baja a $23,50; desde 2.500, a $22,50. ¡El precio descontado aplica a todas las unidades del pedido!',prop:'compras'});
      else pages.push({who:office,text:`Además, cada unidad cuesta ${money(s.cost)} al proveedor. ${l===2?'El plazo siempre será de 12 días en este contrato. Recuerda: un pedido en camino a la vez.':'Muchos pedidos pequeños significan repetir muchas veces los trámites.'}`,prop:'compras'});
      pages.at(-1).lastLabel='Guardar informe';return pages;
    }
    if(office==='almacen')return [{who:office,text:l===0?'Soy Mara. Yo cuido cada caja que llega al almacén. Aunque una caja esté quieta, ocupa espacio y cuesta dinero.':l===1?'¡Bienvenido de nuevo! Para este contrato tenemos 1.800 espacios disponibles. No puedo aceptar un lote más grande, aunque tenga un descuento tentador.':'Por aquí todo listo. Podemos recibir tus accesorios, pero guardar existencias de más también tiene su precio.'},
      {who:office,text:`Guardar una unidad cuesta ${money(s.H)} al año. El cobro depende de cuánto inventario mantengamos y durante cuánto tiempo.`,prop:'almacen'},
      {who:office,text:l===0?'Al llegar un lote, el almacén se llena y las ventas lo vacían de forma constante. El costo se calcula sobre la cantidad media que permanece guardada.':l===1?'Estas son las condiciones del almacén para las cafeteras. Incluye su costo y su capacidad en la decisión que firmes.':'Cuando quede poco inventario, puedes pedir el siguiente lote. Pero si haces el pedido antes de lo necesario, habrá más mercancía guardada.',prop:'almacen',lastLabel:'Guardar informe'}];
    return [{who:office,text:l===0?'¡Qué gusto, jefe! Soy Leo. Aquí conocemos a cada cliente. Los audífonos se venden de forma constante durante todo el mes.':l===1?'¡Las cafeteras están despertando mucho interés! La demanda del nuevo contrato es distinta; apunta los datos actualizados.':'¡Mis clientes no quieren esperar! Si no tenemos accesorios disponibles, compran en otra tienda.'},
      {who:office,text:`Vendemos ${num(s.monthly)} unidades al mes: ${num(s.D)} al año. Cada una se vende a ${money(s.price)}. Mira cómo el inventario baja entre embarques.`,prop:'ventas'},
      {who:office,text:l===2?'Son 40 ventas al día. Cada venta que no atendamos se pierde y genera además una penalización de $30. El barco tardará 12 días: ¡hay que anticiparse!':'El gráfico es un ejemplo con un lote de 600 unidades. Cuando llega otro pedido, el inventario sube. Tu trabajo será elegir el lote que nos deje más utilidad.',prop:'ventas',lastLabel:'Guardar informe'}];
  }
  function stockGraph(){const s=current().scenario,days=600/(s.D/360);return `<svg class="stock-graph" viewBox="0 0 330 130" role="img" aria-label="Ejemplo de inventario: un lote de 600 unidades se agota en ${num(days,1)} días"><path d="M31 15v88h285" fill="none" stroke="#c9b58e"/><path d="M32 25h284M32 64h284" stroke="#dac8a5" stroke-dasharray="3 5"/><path d="M34 25 126 103 126 25 219 103 219 25 313 103" class="stock-line"/><text x="3" y="28">600</text><text x="13" y="105">0</text><text x="32" y="123">0</text><text x="119" y="123">${num(days,1)}</text><text x="212" y="123">${num(days*2,1)}</text><text x="286" y="123">${num(days*3,1)} d</text></svg>`;}
  function clueHTML(office){const s=current().scenario;
    if(office==='compras')return `<span class="clue-label">EL INFORME DE LUCÍA</span><h3>Importación</h3><div class="big-price">${money(s.K)}</div><div class="price-unit">por pedido · aduana y trámites</div>${s.discounts?'<p>Precio por unidad:</p><div class="data-row"><span>1–1.499 unidades</span><strong>$25,00</strong></div><div class="data-row"><span>Desde 1.500</span><strong>$23,50</strong></div><div class="data-row"><span>Desde 2.500</span><strong>$22,50</strong></div>':`<p>Mercancía: <b>${money(s.cost)} por unidad</b>.</p>`}${s.lead?'<p><b>Entrega en 12 días.</b><br>Un pedido en tránsito a la vez.</p>':''}`;
    if(office==='almacen')return `<span class="clue-label">EL INFORME DE MARA</span><h3>Almacenamiento</h3><div class="big-price">${money(s.H)}</div><div class="price-unit">por unidad al año</div>${s.capacity?`<p>Capacidad máxima:<br><b>${num(s.capacity)} unidades</b>.</p>`:'<p>Las cajas salen poco a poco.<br>Pagamos por el inventario promedio.</p>'}`;
    return `<span class="clue-label">LOS DATOS DE LEO</span><h3>Ventas mensuales</h3><div class="big-price">${num(s.monthly)}</div><div class="price-unit">unidades al mes</div><div class="data-row"><span>Demanda anual</span><strong>${num(s.D)} uds.</strong></div><div class="data-row"><span>Precio de venta</span><strong>${money(s.price)}</strong></div>${stockGraph()}<p>${s.lead?'40 unidades/día · $30 de penalización por venta perdida.':'Ejemplo: lote de 600 unidades.'}</p>`;
  }
  function visitOffice(office){
    if(busy)return;initAudio();tone(380,.07,.08);
    if(office==='despacho'){if(state.last&&state.phase==='result'){showResult(false);return;}if(state.completed){showResult(false);return;}if(state.seen.length<3){const missing=['compras','almacen','ventas'].filter(o=>!state.seen.includes(o));toast(`Antes de decidir, visita ${missing.map(o=>o==='almacen'?'Almacén':o==='compras'?'Compras':'Ventas').join(', ')}.`);return;}openDecision();return;}
    conversation(office,officeScript(office),()=>{const first=!state.seen.includes(office);if(first)state.seen.push(office);showMap();if(first){tone(660,.12,.12);tone(880,.15,.1,'sine',.1);toast(state.seen.length===3?'¡Los tres informes! Entra a tu despacho para decidir.':`Informe de ${people[office].name} guardado en la libreta.`);}});
  }
  function fillNotebook(){const s=current().scenario;$('notebook-intro').textContent=`Contrato ${state.level+1}: ${current().title}. Meta de utilidad: ${money(current().target)}.`;
    const facts={compras:`Cada pedido: <b>${money(s.K)}</b>. ${s.discounts?'Compra: $25 por unidad; $23,50 desde 1.500; $22,50 desde 2.500. Descuento sobre todo el lote.':`Compra: <b>${money(s.cost)} por unidad</b>.`}${s.lead?' Entrega fija en <b>12 días</b>.':''}`,almacen:`Almacenar: <b>${money(s.H)} por unidad/año</b>. ${s.capacity?`Capacidad máxima: <b>${num(s.capacity)} unidades</b>.`:'Costo proporcional al inventario promedio.'}`,ventas:`Ventas: <b>${num(s.monthly)} unidades/mes</b>, es decir, <b>${num(s.D)} al año</b>. Precio de venta: <b>${money(s.price)}</b>.${s.lead?' Son <b>40 unidades al día</b>. Penalización adicional de <b>$30 por venta perdida</b>.':''}`};
    $('collected-clues').innerHTML=['compras','almacen','ventas'].map(o=>`<article class="clue-entry"><span class="clue-owner">${people[o].name.toUpperCase()}</span><h3>${o==='compras'?'Compras':o==='almacen'?'Almacén':'Ventas'} ${state.seen.includes(o)?'✓':''}</h3>${state.seen.includes(o)?`<p>${facts[o]}</p>`:'<p class="missing">Todavía tienes que hablar con este equipo.</p>'}</article>`).join('');
  }
  function openNotebook(){fillNotebook();if($('decision').open){openedNotebookFromDesk=true;$('decision').close();}$('notebook').showModal();}
  function openDecision(){stopSpeech();camera('despacho');$('office-hotspots').hidden=true;$('map-dock').hidden=true;$('objective').hidden=true;
    $('decision-letter').textContent=`${state.name}, ya escuchaste al equipo. Haz tus cuentas y firma la estrategia para ${current().scenario.product.toLowerCase()}.`;
    $('contract-target').textContent=money(current().target);$('signature-name').textContent=state.name;
    $('answer').value='';$('reorder-percent').value='';$('reorder-question').hidden=!current().scenario.lead;$('answer-error').hidden=true;mode='q';setMode('q');$('decision').showModal();
  }
  function readAnswer(){const s=current().scenario,raw=$('answer').value.trim(),n=raw===''?NaN:Number(raw),q=mode==='q'?n:n>0?Math.round(s.D/n):NaN;
    const rawR=$('reorder-percent').value.trim(),percent=s.lead?(rawR===''?NaN:Number(rawR)):0;return {q,percent,n};}
  function updateAnswer(){const {q,percent}=readAnswer(),s=current().scenario;
    $('answer-equivalent').textContent=Number.isFinite(q)&&q>=1?`Lote de ${num(q)} unidades · ≈ ${num(s.D/q,2)} pedidos por año de demanda · ${num(360*q/s.D,1)} días de ventas por lote.`:'';
    $('reorder-equivalent').textContent=s.lead&&Number.isFinite(q)&&Number.isFinite(percent)?`El pedido se activa cuando quedan ${num(q*percent/100,1)} unidades.`:'';
    $('answer-error').hidden=true;
  }
  function setMode(next){const old=readAnswer();mode=next;$('mode-q').classList.toggle('selected',mode==='q');$('mode-n').classList.toggle('selected',mode==='n');$('mode-q').setAttribute('aria-pressed',mode==='q');$('mode-n').setAttribute('aria-pressed',mode==='n');
    $('answer-label').textContent=mode==='q'?'¿Cuántas unidades vamos a importar en cada pedido?':'¿Cuántos pedidos haríamos por año de demanda?';$('answer-unit').textContent=mode==='q'?'unidades':'pedidos/año';$('answer').step=mode==='q'?'1':'any';
    if(Number.isFinite(old.q)&&old.q>0)$('answer').value=mode==='q'?old.q:Number((current().scenario.D/old.q).toFixed(4));updateAnswer();}
  function submitDecision(event){event.preventDefault();if(busy)return;const {q,percent}=readAnswer(),result=P.settle(state,q,percent);
    if(!result.valid){$('answer-error').textContent=result.error;$('answer-error').hidden=false;return;}
    state.history=A.record(state.history,state.level,result);
    initAudio();pending=result;busy=true;state.phase='simulation';save();$('decision').close();$('dialogue').hidden=true;$('hero-character').hidden=true;$('clue-prop').hidden=true;$('back-map').hidden=true;$('location-title').hidden=true;camera('map');$('simulation').hidden=false;
    let tick=0;const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const events=['Lucía prepara los trámites del embarque.','Mara recibe las cajas y organiza el almacén.','Leo atiende a los clientes. El inventario baja.','El equipo repite tu política de pedidos.'];
    const step=()=>{const s=current().scenario,r=pending.result;tick++;const day=tick/80*360,phase=day%r.cycleDays,stock=Math.max(r.safety,r.q+r.safety-phase*s.D/360);$('sim-month').textContent=months[Math.min(11,Math.floor(day/30))];$('sim-event').textContent=stock<=.01?'No quedan productos: se pierden ventas.':s.lead&&stock<=r.r?'El nuevo pedido viaja hacia el puerto.':events[Math.floor(tick/10)%events.length];$('sim-stock-fill').style.width=`${stock/(r.q+r.safety)*100}%`;$('sim-stock-text').textContent=`Inventario: ${num(stock)} unidades`;
      if(tick>=80)finishSimulation();};
    step();simTimer=setInterval(step,reduceMotion?6:100);
  }
  function finishSimulation(){if(!busy||!pending)return;clearInterval(simTimer);simTimer=null;busy=false;state.last=pending;state.bank=pending.bank;state.upgrade=pending.upgrade;state.phase='result';state.completed=state.level===2&&state.bank>=P.GOAL&&pending.delta>=0;pending=null;save();$('simulation').hidden=true;showMap();state.phase='result';save();showResult(true);if(state.level===2)openStudentReport();}
  function chair(level){const colors=[['#9b7250','#c09b72'],['#9b6344','#d7a27b'],['#367986','#70a5ac'],['#3c5c66','#d5ad55']][level];return `<svg viewBox="0 0 180 180" role="img" aria-label="${['Sillón viejo con remiendos','Sillón reparado','Sillón cómodo tapizado','Sillón de lujo con detalles dorados'][level]}"><ellipse cx="90" cy="163" rx="64" ry="10" fill="#6d825c22"/><path d="M45 127 38 164h14l9-33m65-4 12 37h-14l-9-33" fill="${level===3?'#ac8138':'#70523a'}"/><rect x="39" y="20" width="103" height="114" rx="${level===0?'16':'25'}" fill="${colors[0]}" stroke="${level===3?'#d3a84a':'#6a5a42'}" stroke-width="${level===3?'7':'3'}"/><rect x="49" y="30" width="83" height="82" rx="18" fill="${colors[1]}"/><path d="M50 104h81l17 28H31Z" fill="${colors[0]}" stroke="#6d614b" stroke-width="2"/><path d="M34 98h16v43H28V99q0-16 13-15m93 14h-16v43h22V99q0-16-13-15" fill="${colors[1]}" stroke="${colors[0]}" stroke-width="5"/>${level===0?'<path d="m80 51 24 2-2 25-24-2Z" fill="#dfc9a0" stroke="#836447" stroke-dasharray="3 3" stroke-width="2"/><path d="m53 92 11-7-3 14 13-5" fill="none" stroke="#765337" stroke-width="3"/><path d="M101 111 96 119l12 5" fill="none" stroke="#cbb282" stroke-width="3"/>':'<path d="m70 52 19 15 21-15m-40 37 19-22 21 22" fill="none" stroke="#ffffff22" stroke-width="2"/><circle cx="89" cy="67" r="4" fill="#233f4533"/>'}${level===3?'<path d="m70 19 4-17 16 10 16-10 4 17" fill="#e7c268" stroke="#b9933f" stroke-width="2"/><circle cx="90" cy="15" r="3" fill="#fff3b4"/>':''}</svg>`;}
  function celebrate(){if(reduceMotion)return;$('results').append($('celebration'));$('celebration').innerHTML='';for(let i=0;i<55;i++){const el=document.createElement('span');el.className='confetti'+(i%7===0?' star':'');el.textContent=i%7===0?'✦':'';el.style.left=`${Math.random()*100}%`;el.style.setProperty('--drift',`${Math.random()*300-150}px`);el.style.animationDelay=`${Math.random()*.9}s`;el.style.animationDuration=`${2+Math.random()*2}s`;if(i%7!==0)el.style.background=['#f2cb62','#e67a57','#7fc1ac','#e9e6c2'][i%4];$('celebration').append(el);}setTimeout(()=>$('celebration').replaceChildren(),5000);}
  function hintHTML(level){
    const base='<p>Primero expresa todos los datos en el mismo período: demanda anual <b>D</b>, costo fijo de importar un pedido <b>K</b> y almacenamiento por unidad y año <b>H</b>.</p><p>Si el lote tiene <b>Q</b> unidades, el costo anual de pedir es <b>(D / Q) × K</b>. Con reposición inmediata y ventas constantes, el inventario medio es <b>Q / 2</b> y almacenarlo cuesta <b>(Q / 2) × H</b>.</p>';
    if(level===0)return base+'<p>En este contrato, cambiar Q no cambia los ingresos ni el precio de compra. Para maximizar la ganancia, minimiza la suma de pedir y almacenar. Pedir poco aumenta los trámites; pedir mucho aumenta el inventario.</p><p>Deriva esa suma respecto de Q e iguala la derivada a cero, o usa <b>Q* = √(2DK / H)</b>. Calcula con los datos de tus informes y compara los enteros vecinos. Finalmente comprueba la ganancia: ingresos menos compra, trámites y almacenamiento.</p>';
    if(level===1)return base+'<p>Aquí también cambia el precio de compra. Escribe el costo total anual de cada tramo: <b>D × precio del tramo + (D / Q) × K + (Q / 2) × H</b>.</p><p>Calcula el candidato de Wilson y verifica si pertenece al tramo que estás evaluando. Revisa además los límites donde empieza un descuento y el límite del almacén. Descarta las cantidades que no quepan o que no tengan derecho a ese precio.</p><p>Compara el costo total de los candidatos factibles, con unidades enteras. Un precio unitario menor sólo conviene si el ahorro compensa los otros costos. Elige la alternativa con mayor ganancia total.</p>';
    return base+'<p>Separa dos decisiones: <b>cuánto pedir</b> y <b>cuándo pedir</b>. Usa Wilson para estudiar el lote y comprueba los enteros vecinos.</p><p>Convierte la demanda anual en demanda diaria usando el año comercial del juego. El punto de reorden debe cubrir lo que se venderá mientras viaja el barco: <b>demanda diaria × plazo de entrega</b>.</p><p>Para introducirlo en el juego, convierte ese inventario a porcentaje de tu propio lote: <b>(punto de reorden / Q) × 100</b>. No confundas unidades con porcentaje: si cambias Q, debes recalcularlo.</p><p>Un punto demasiado bajo pierde ventas y genera penalizaciones. Uno demasiado alto acumula una reserva que cuesta almacenar. Comprueba ambos efectos al comparar la ganancia de tu estrategia.</p>';
  }
  function refreshHintOffer(){
    const status=A.hintStatus(state);
    $('paid-hint-offer').hidden=!status.eligible;
    $('buy-hint').disabled=!status.owned&&!status.canBuy;
    $('buy-hint').textContent=status.owned?'Releer mi pista · ya pagada':`Pedir una pista · ${money(A.HINT_COST)}`;
    $('hint-purchase-note').textContent=status.owned?'Puedes consultarla de nuevo sin otro cobro.':status.reason||'Un solo pago por contrato. Se descuenta del fondo y no se devuelve al reintentar.';
    $('decision-hint').hidden=!status.owned;
  }
  function openHint(){
    let status=A.hintStatus(state);
    if(!status.owned){
      const purchase=A.purchaseHint(state);if(!purchase.valid){toast(purchase.error);return;}
      state=purchase.state;
      const previous=state.last.result;state.last=P.settle(state,previous.q,previous.percent);
      state.bank=state.last.bank;state.upgrade=state.last.upgrade;
      state.completed=state.level===2&&state.bank>=P.GOAL&&state.last.delta>=0;
      save();updateHUD();showResult(false);
    }
    const entry=A.normalize(state.history).find(item=>item.level===state.level);
    $('hint-receipt').textContent=`Pista del contrato ${state.level+1} · ${money(A.HINT_COST)} pagados después del intento ${entry.hint.afterAttempt}. Releerla no cuesta más.`;
    $('hint-content').innerHTML=hintHTML(state.level);
    $('hint-dialog').showModal();$('hint-title').focus({preventScroll:true});$('hint-dialog').scrollTop=0;
  }
  function helpDescription(entry){
    const parts=[];
    if(entry.hint)parts.push(`Pista de ${money(entry.hint.cost)} tras el intento ${entry.hint.afterAttempt}`);
    if(entry.solutionAfterAttempt)parts.push(`Solución final consultada tras el intento ${entry.solutionAfterAttempt}`);
    return parts.join(' · ')||'Sin ayuda registrada';
  }
  function reportRowsHTML(report){
    return report.rows.map(row=>`<article class="student-contract"><span class="paper-eyebrow">CONTRATO ${row.level+1}</span><h3>${P.contracts[row.level].title}</h3><div class="report-values"><div><span>Primera ganancia</span><strong>${money(row.firstProfit,2)}</strong></div><div><span>Última ganancia</span><strong>${money(row.profit,2)}</strong></div><div><span>Máxima posible</span><strong>${money(row.maxProfit,2)}</strong></div><div><span>Intentos</span><strong>${num(row.attempts)}</strong></div></div><p class="help-record ${row.hint||row.solutionAfterAttempt?'used-help':''}">${helpDescription(row)}</p></article>`).join('');
  }
  function openStudentReport(){
    if(!A.canReview(state))return;
    const report=A.report(state.history);
    $('student-report-title').textContent='¡Gracias por jugar!';
    $('student-report-name').textContent=`Gerencia: ${state.name} · ${report.complete?'Tres contratos entregados':`Registro disponible: ${report.rows.length} de los tres contratos`}.`;
    $('student-report-content').innerHTML=`<section class="report-totals"><div><span>Ganancia total conseguida</span><strong>${money(report.profit,2)}</strong></div><div><span>Máxima ganancia total posible</span><strong>${money(report.maxProfit,2)}</strong></div></section><p class="small-note">Sumamos la última ganancia de cada contrato entregado, sin acumular reintentos. Total de las primeras propuestas: <b>${money(report.firstProfit,2)}</b>.</p><div class="report-statline"><span><b>${num(report.attempts)}</b> intentos</span><span><b>${report.aidedContracts}</b> ${report.aidedContracts===1?'contrato con ayuda':'contratos con ayuda'}</span><span><b>${money(report.hintSpent)}</b> en pistas</span></div>${reportRowsHTML(report)}<p class="report-fund">Fondo de empresa al cierre: <b>${money(state.bank,2)}</b>. Es distinto de la ganancia total: incluye el fondo inicial, las metas y el gasto en pistas.</p>`;
    prepareReportFile();$('student-report').showModal();$('student-report-title').focus({preventScroll:true});$('student-report').scrollTop=0;
  }
  function prepareReportFile(){
    if(!A.canReview(state))return;
    const report=A.report(state.history),lines=['PUERTO FORTUNA · INFORME DE GERENCIA','¡Gracias por jugar!','Estudiante: '+state.name,`Contratos entregados: ${report.rows.length}/3`,'',`Ganancia total conseguida (últimas propuestas): ${money(report.profit,2)}`,`Máxima ganancia total posible: ${money(report.maxProfit,2)}`,`Ganancia total de primeras propuestas: ${money(report.firstProfit,2)}`,`Intentos: ${report.attempts} · Contratos con ayuda: ${report.aidedContracts} · Gasto en pistas: ${money(report.hintSpent)}`,''];
    for(const row of report.rows)lines.push(`CONTRATO ${row.level+1}: ${P.contracts[row.level].title}`,`Primera propuesta: ${num(row.first.q)} unidades${row.level===2?` · reorden ${num(row.first.percent,2)} %`:''}`,`Última propuesta: ${num(row.last.q)} unidades${row.level===2?` · reorden ${num(row.last.percent,2)} %`:''}`,`Ganancia primera: ${money(row.firstProfit,2)} · última: ${money(row.profit,2)} · máxima: ${money(row.maxProfit,2)}`,`Intentos: ${row.attempts} · ${helpDescription(row)}`,'');
    lines.push(`Fondo al cierre: ${money(state.bank,2)}`,'Las ganancias se suman una sola vez por contrato. El fondo descuenta metas y pistas.','Registro local del juego; acompáñalo con tus cálculos para tu docente.');
    const text=lines.join('\n');$('report-copy').value=text;
    if(reportFileURL)URL.revokeObjectURL(reportFileURL);
    reportFileURL=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/plain;charset=utf-8'}));
    $('download-report').href=reportFileURL;

  }
  function balanceHTML(s,result,best=null){
    const rows=[['Ventas','revenue'],['Compra de productos','purchase'],['Aduana y trámites','ordering'],['Almacenamiento','holding']];
    if(s.lead)rows.push(['Penalización por ventas perdidas','penalty']);rows.push(['Utilidad','profit']);
    return `<table><thead><tr><th>Cuenta anual</th><th>Tu decisión</th>${best?'<th>Referencia óptima</th>':''}</tr></thead><tbody>${rows.map(([label,k])=>`<tr class="${k==='profit'?'total':''}"><td>${label}</td><td>${money(result[k],2)}</td>${best?`<td>${money(best[k],2)}</td>`:''}</tr>`).join('')}</tbody></table>`;
  }
  function openDebrief(){
    if(!A.canReview(state))return;
    $('debrief-content').innerHTML=A.normalize(state.history).map(entry=>{
      const s=P.contracts[entry.level].scenario,result=E.evaluate(s,entry.first.q,entry.first.percent),best=E.optimal(s);
      return `<article class="debrief-contract"><span class="paper-eyebrow">CONTRATO ${entry.level+1}</span><h3>${P.contracts[entry.level].title}</h3><p><b>Primera propuesta registrada:</b> ${num(entry.first.q)} unidades${s.lead?` · reorden al ${num(entry.first.percent,2)} %`:''}.<br>Propuestas entregadas: ${num(entry.attempts)}.</p><div class="review-table">${balanceHTML(s,result,best)}</div><details><summary>Desarrollo del modelo</summary>${explanationHTML(entry.level,{result,best,gap:Math.max(0,best.profit-result.profit)})}</details></article>`;
    }).join('')+'<p class="review-reference">Modelo: demanda constante, año de 360 días y los costos indicados por cada equipo. Referencia: <a href="https://scx-static-assets.s3.amazonaws.com/SCx%20Key%20Concept%20Documents/MITx_SCx_KeyConcept_SC1x_FV.pdf#page=24" target="_blank" rel="noopener">MITx · Inventarios y EOQ</a>.</p>';
    if($('menu').open)$('menu').close();
    $('debrief-content').querySelectorAll('.debrief-contract details').forEach((detail,index)=>detail.addEventListener('toggle',()=>{
      if(!detail.open)return;const entry=A.normalize(state.history)[index];
      state.history=A.recordSolution(state.history,entry.level);save();
    }));
    $('debrief').showModal();$('debrief-title').focus({preventScroll:true});$('debrief').scrollTop=0;
  }
  function explanationHTML(level,r){
    const s=P.contracts[level].scenario;
    let solution=`<p><b>Mejor lote: ${num(r.best.q)} unidades</b>. Aproximadamente ${num(r.best.orders,2)} pedidos por año; uno cada ${num(r.best.cycleDays,1)} días.</p><p>Wilson: Q* = √(2 × ${num(s.D)} × ${num(s.K)} / ${num(s.H)}) = ${num(Math.sqrt(2*s.D*s.K/s.H),2)}. Comparamos lotes enteros.</p>`;
    if(s.discounts)solution+='<p>Con descuentos, el costo de compra también importa. Comparamos los tramos factibles: el descuento de 1.500 unidades compensa el almacén adicional. La oferta de 2.500 no cabe. El lote óptimo es 1.500.</p>';
    if(s.lead)solution+=`<p>Punto de reorden: 40 unidades/día × 12 días = <b>480 unidades</b>. Con el lote óptimo de 4.800 equivale al <b>10 %</b>. Si cambias el lote, cambia el porcentaje necesario.</p><p>Tu estrategia pierde ${num(r.result.lost,1)} ventas al año y mantiene ${num(r.result.safety,1)} unidades de reserva adicional.</p>`;
    solution+=`<p>Tu utilidad queda ${money(r.gap,2)} por debajo del óptimo. Tres estrellas requieren una pérdida de utilidad no mayor al 2 % de sus costos de pedir y almacenar: ${money((r.best.ordering+r.best.holding)*.02,2)}.</p>`;
    return solution;
  }
  function showResult(animate=false){
    const r=state.last;if(!r)return;const zero=r.bank<=0,final=state.level===2&&r.delta>=0;
    $('result-stars').innerHTML=[1,2,3].map(n=>`<span class="${n<=r.stars?'earned':''}">★</span>`).join('');$('result-stars').setAttribute('aria-label',`${r.stars} de 3 estrellas`);
    $('results').classList.toggle('gameover',zero);
    $('result-eyebrow').textContent=zero?'EL FONDO LLEGÓ A CERO':state.completed?'EL SUEÑO DE ATLAS SE HIZO REALIDAD':`CIERRE DEL CONTRATO ${state.level+1}`;
    $('result-title').textContent=zero?'El puerto se queda en silencio.':state.completed?'¡Puerto Fortuna prospera!':r.exact?'¡La máxima ganancia!':r.stars===3?'¡Una gerencia brillante!':r.stars===2?'Cumplimos… pero podemos más.':'Nos faltó ganancia.';
    $('result-narrative').textContent=zero?`${state.name}, no alcanzamos la meta y el fondo se agotó. Atlas cierra esta partida. Revisa las cuentas de Lucía y vuelve a empezar con lo aprendido.`:state.completed?`¡Lo lograste, ${state.name}! Superaste los ${money(P.GOAL)} en el fondo y cumpliste los tres contratos. El pequeño puerto ya tiene un gran futuro.`:r.stars===3?`¡Bravo, ${state.name}! ${r.exact?'Tu pedido obtiene la mejor utilidad posible.':'Tu estrategia queda muy cerca de la mejor utilidad posible.'} Ernesto manda renovar tu sillón para celebrar.`:r.stars===2?`La empresa ganó lo necesario, ${state.name}. Pero el gerente de Nova Imports pasa en su deportivo: una estrategia mejor habría dejado más dinero.`:`La diferencia salió de nuestro fondo, ${state.name}. Atlas necesita una estrategia mejor para cumplir el contrato.`;
    $('furniture-before').innerHTML=chair(state.baseUpgrade);$('furniture-after').innerHTML=chair(r.delta<0?0:state.upgrade);
    $('furniture-after').parentElement.classList.toggle('upgraded',state.upgrade>state.baseUpgrade);
    $('upgrade-word').textContent=state.upgrade>state.baseUpgrade?'MEJORA DESBLOQUEADA':'TU DESPACHO';
    $('upgrade-title').textContent=zero?'Cerrado por ahora':state.upgrade>state.baseUpgrade?['','¡Adiós, remiendos!','Comodidad de gerente','Un sillón de primera'][state.upgrade]:r.delta<0?'Mantenimiento pendiente':'El sillón puede esperar';
    $('rival-car').hidden=zero||r.stars===3;$('earned-profit').textContent=money(r.result.profit,2);$('maximum-profit').textContent=money(r.best.profit,2);$('target-profit').textContent=money(r.target);$('fund-delta').textContent=(r.netDelta>=0?'+':'−')+money(Math.abs(r.netDelta));$('fund-delta-card').classList.toggle('negative',r.netDelta<0);
    $('profit-distance').textContent=r.exact?'Tu estrategia alcanza la ganancia máxima.':`Diferencia con la máxima: ${money(r.gap,2)}. Tu ganancia equivale al ${num(r.result.profit/r.best.profit*100,2)} % de la máxima posible.`;
    $('fund-explanation').textContent=`Fondo: ${money(state.baseBank)} ${r.delta>=0?'+':'−'} ${money(Math.abs(r.delta))}${r.hintCost?` − ${money(r.hintCost)} de pista`:''} = ${money(r.bank)}${zero?' (mínimo 0)':''}. ${final&&!state.completed?`Sigues en pie, pero falta llegar a la meta final de ${money(P.GOAL)}.`:''}`;
    let meter=$('result-bank-panel');if(!meter){meter=document.createElement('div');meter.id='result-bank-panel';meter.className='result-bank-panel';$('fund-explanation').after(meter);}
    meter.innerHTML=`<div><span>Fondo de la empresa</span><strong>${money(r.bank)} / ${money(P.GOAL)}</strong></div><div class="bank-track" role="progressbar" aria-label="Fondo hacia la meta" aria-valuemin="0" aria-valuemax="${P.GOAL}" aria-valuenow="${Math.min(P.GOAL,Math.round(r.bank))}"><span style="width:${Math.min(100,(animate?state.baseBank:r.bank)/P.GOAL*100)}%"></span><i></i></div>`;
    if(animate)requestAnimationFrame(()=>requestAnimationFrame(()=>{meter.querySelector('.bank-track>span').style.width=`${Math.min(100,r.bank/P.GOAL*100)}%`;}));
    $('harbor-change').textContent=zero?'El muelle cierra y la lluvia llega al patio.':r.delta<0?'El puerto pierde color y quedan reparaciones pendientes.':state.upgrade>state.baseUpgrade?['','Tu despacho mejora. El equipo celebra una estrategia brillante.','Encendimos las guirnaldas: el puerto celebra tu segunda mejora.','¡Atlas luce su gerencia de oro! El puerto celebra tus decisiones.'][state.upgrade]:'El puerto sigue activo. Una estrategia más eficiente permitirá renovarlo.';
    $('accounting-table').innerHTML=balanceHTML(current().scenario,r.result);$('result-details').open=false;
    $('result-review').hidden=!A.canReview(state);
    $('result-report').hidden=!A.canReview(state);refreshHintOffer();
    $('result-next').hidden=!zero&&r.delta<0;$('result-next').textContent=zero?'Reabrir una nueva empresa':state.completed?'Visitar mi empresa':final?'Empezar una nueva travesía':'Ver la siguiente novedad';
    $('result-retry').hidden=zero;$('result-retry').textContent=A.canReview(state)?'Practicar este contrato':'Rehacer mi estrategia';$('retry-note').hidden=zero;
    if(!$('results').open)$('results').showModal();
    $('result-title').focus({preventScroll:true});$('results').scrollTop=0;
    if(animate){fanfare(r.stars);if(r.stars===3)celebrate();$('bank-button').classList.add('changed');setTimeout(()=>$('bank-button').classList.remove('changed'),1600);}
  }
  function begin(name){state={...P.fresh(name),history:[]};saved=null;$('continue-saved').hidden=true;initAudio();save();chapterIntro();}
  function restart(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());stopSpeech();stopTyping();clearInterval(simTimer);busy=false;pending=null;const name=state.name||'Gerente';begin(name);}
  $('name-form').addEventListener('submit',event=>{event.preventDefault();const name=$('player-name').value.trim();if(!name){$('player-name').focus();return;}begin(name.slice(0,24));});
  if(saved){$('continue-saved').hidden=false;$('continue-saved').textContent=`Continuar como ${saved.name} · capítulo ${saved.level+1}`;}
  $('continue-saved').addEventListener('click',()=>{if(!saved)return;state=saved;initAudio();showMap();if(state.last){state.phase='result';showResult(false);}else toast(`¡De vuelta al puerto, ${state.name}!`);});
  $('dialogue-next').addEventListener('click',nextPage);$('dialogue-text').addEventListener('click',()=>{if(typing)completeText();});
  $('back-map').addEventListener('click',showMap);document.querySelectorAll('[data-office]').forEach(b=>b.addEventListener('click',()=>visitOffice(b.dataset.office)));
  $('notebook-button').addEventListener('click',openNotebook);$('consult-clues').addEventListener('click',openNotebook);
  $('notebook').addEventListener('close',()=>{if(openedNotebookFromDesk){openedNotebookFromDesk=false;$('decision').showModal();}});
  $('decision').addEventListener('close',()=>{if(!busy&&!openedNotebookFromDesk)showMap();});
  $('mode-q').addEventListener('click',()=>setMode('q'));$('mode-n').addEventListener('click',()=>setMode('n'));$('answer').addEventListener('input',updateAnswer);$('reorder-percent').addEventListener('input',updateAnswer);$('order-form').addEventListener('submit',submitDecision);$('skip-sim').addEventListener('click',finishSimulation);
  $('result-tour').addEventListener('click',()=>{$('results').close();showMap();toast(state.bank<=0?'Entra a tu despacho para reabrir una empresa.':state.last?.delta<0?'Entra a tu despacho para rehacer la estrategia y reparar el puerto.':'Explora tus mejoras. Entra a tu despacho para continuar.');});
  $('result-retry').addEventListener('click',()=>{$('results').close();state=P.retry(state);state.completed=false;showMap();toast('Volvemos al inicio de este contrato. El fondo se restaura y tu primera propuesta queda registrada.');});
  $('result-next').addEventListener('click',()=>{const r=state.last;if(!r)return;$('results').close();if(r.bank<=0||(state.level===2&&!state.completed)){restart();return;}if(state.completed){showMap();conversation('map',[{text:`Mira lo que construimos, ${state.name}. El fondo alcanza ${money(state.bank)}, la empresa está renovada y tus decisiones hicieron la diferencia. ¡Este puerto lleva tu firma!`,lastLabel:'Explorar mi empresa'}],showMap);return;}const advanced=P.next(state);if(advanced){state=advanced;save();chapterIntro();}});
  $('results').addEventListener('cancel',()=>{if(state.bank<=0)state.phase='result';});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
  $('bank-button').addEventListener('click',()=>$('rules').showModal());$('sound-button').addEventListener('click',()=>{$('menu').close();$('settings').showModal();});
  $('menu-button').addEventListener('click',()=>{$('restart-confirm').hidden=true;$('menu').showModal();});$('restart-button').addEventListener('click',()=>$('restart-confirm').hidden=false);$('confirm-restart').addEventListener('click',restart);
  $('credits-button').addEventListener('click',()=>{$('menu').close();$('credits').showModal();});
  $('result-review').addEventListener('click',openDebrief);$('debrief-button').addEventListener('click',openDebrief);
  $('buy-hint').addEventListener('click',openHint);$('decision-hint').addEventListener('click',openHint);
  $('result-report').addEventListener('click',openStudentReport);$('report-button').addEventListener('click',()=>{$('menu').close();openStudentReport();});
  $('expand-clue').addEventListener('click',()=>{const office=sequence[page]?.prop;if(!office)return;completeText();$('report-title').textContent='La ficha de '+people[office].name;$('report-content').innerHTML=clueHTML(office);$('office-report').showModal();});
  $('rules-button').addEventListener('click',()=>{$('menu').close();$('rules').showModal();});
  if(document.documentElement.requestFullscreen){const fullscreen=document.createElement('button');fullscreen.className='outline-button full-width';fullscreen.textContent='Jugar en pantalla completa';fullscreen.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();$('menu').close();}catch{toast('El navegador no permitió la pantalla completa.');}});$('rules-button').before(fullscreen);}
  document.querySelectorAll('input[name="voice"]').forEach(input=>{input.checked=input.value===voice;input.addEventListener('change',()=>{voice=input.value;stopSpeech();initAudio();saveSound();});});
  $('volume').value=volume*100;$('volume').addEventListener('input',()=>{volume=Number($('volume').value)/100;saveSound();});
  function saveSound(){try{localStorage.setItem(AUDIOKEY,JSON.stringify({voice,volume,musicVolume}));}catch{} }
  document.querySelectorAll('[data-radio]').forEach(button=>button.addEventListener('click',()=>setRadio(!musicEnabled)));
  $('music-enabled').addEventListener('change',()=>setRadio($('music-enabled').checked));
  $('music-volume').addEventListener('input',()=>{musicVolume=Number($('music-volume').value)/100;syncMusic();saveSound();});
  $('background-music').addEventListener('playing',()=>{updateRadio();$('music-status').textContent='Tropico · en reproducción';});
  $('background-music').addEventListener('pause',updateRadio);
  $('background-music').addEventListener('error',()=>{musicEnabled=false;updateRadio();$('music-status').textContent='No se pudo cargar la música. Puedes seguir jugando.';});
  $('test-voice').addEventListener('click',()=>{initAudio();if(voice==='speech')talkVoice('¡Bienvenido a Puerto Fortuna! Tu equipo está listo para trabajar.','director');else if(voice==='game')[180,230,190,250,160,210].forEach((f,i)=>tone(f,.08,.12,'triangle',i*.1));});
  document.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&!$('dialogue').hidden&&$('name-entry').hidden&&!document.querySelector('dialog[open]')&&!['BUTTON','INPUT','TEXTAREA'].includes(event.target.tagName)){event.preventDefault();nextPage();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSpeech();if(typing)completeText();}syncMusic();});
  $('renovation-flags').innerHTML=Array.from({length:20},()=>'<span></span>').join('');
  syncMusic();
  updateHUD();
})();
