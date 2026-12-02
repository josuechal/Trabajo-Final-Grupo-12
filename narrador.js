'use strict';

// El narrador se activa por pestaña y sólo sintetiza texto tras una acción del usuario.
const prepararOpcionesDeVoz = (() => {
  const motor = window.speechSynthesis;
  const disponible = Boolean(motor && window.SpeechSynthesisUtterance);
  const principal = document.querySelector('#main');
  const ventana = document.querySelector('#modal');
  let activo = false;
  let lectura = 0;
  let vistaAnterior = '';
  let ultimoError = '';
  let enPausa = false;
  let velocidad = 1;
  let volumen = 1;
  const acceso = document.querySelector('#narrador-directo');
  const pausa = document.querySelector('#narrador-pausa');

  function detener() {
    lectura++;
    motor?.cancel();
  }

  function detenerLectura() {
    if (!activo) return;
    detener();
    enPausa = false;
    actualizarControles();
    const estado = ventana.querySelector('#narrador-estado');
    if (estado) estado.textContent = 'Lectura detenida.';
  }

  function zonaActiva() {
    const abiertas = Array.from(document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]'));
    const dialogo = abiertas[abiertas.length - 1];
    if (dialogo) return dialogo.querySelector('#modal-content') || dialogo;
    return principal;
  }

  function textoLegible(nodo) {
    if (nodo.nodeType === Node.TEXT_NODE) return nodo.textContent.trim();
    if (nodo.nodeType !== Node.ELEMENT_NODE) return '';
    if (nodo.matches('input, textarea, select, datalist, script, style, [hidden], [inert], [aria-hidden="true"], [contenteditable], .eyebrow')) return '';
    const estilo = getComputedStyle(nodo);
    if (estilo.display === 'none' || estilo.visibility === 'hidden') return '';
    if (nodo.hasAttribute('aria-label') && nodo.matches('a, button, canvas')) return nodo.getAttribute('aria-label');
    if (nodo.tagName === 'IMG') return nodo.alt;
    if (nodo.matches('details:not([open])')) {
      const resumen = nodo.querySelector('summary');
      return resumen ? textoLegible(resumen) : '';
    }
    return Array.from(nodo.childNodes, textoLegible).filter(Boolean).join(' ');
  }

  function hablar(texto) {
    if (!activo || enPausa || !texto.trim()) return;
    detener();
    const turno = lectura;
    const voces = motor.getVoices().filter(voz => /^es(?:-|$)/i.test(voz.lang));
    const voz = voces.find(voz => voz.localService) || voces[0];
    // Dividir lecturas largas evita los límites de longitud de algunos motores.
    const partes = texto.match(/\S.{0,159}(?=\s|$)|\S.{0,159}/gs) || [];
    let indice = 0;
    function siguiente() {
      if (turno !== lectura || indice === partes.length) return;
      const frase = new SpeechSynthesisUtterance(partes[indice++]);
      frase.lang = voz?.lang || 'es-PE';
      if (voz) frase.voice = voz;
      frase.rate = velocidad;
      frase.volume = volumen;
      frase.onend = siguiente;
      frase.onerror = evento => {
        if (turno !== lectura || ['canceled', 'interrupted'].includes(evento.error)) return;
        activo = false;
        detener();
        ultimoError = 'No se pudo reproducir la voz. Revisa las voces instaladas y vuelve a activar el narrador.';
        actualizarControles();
        if (!ventana.open || !ventana.querySelector('#narrador-estado')) toast(ultimoError);
      };
      motor.speak(frase);
    }
    siguiente();
  }

  function descripcion(control) {
    const referencias = (control.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    const nombre = referencias.map(id => document.getElementById(id)).filter(Boolean).map(textoLegible).join(' ')
      || control.getAttribute('aria-label')
      || Array.from(control.labels || [], textoLegible).join(' ')
      || textoLegible(control) || control.title || control.placeholder;
    if (!nombre) return '';
    if (control.matches('input[type="checkbox"], input[type="radio"]')) {
      return nombre + (control.checked ? ', marcado' : ', sin marcar');
    }
    if (control.matches('select')) return nombre + ', lista, ' + (control.selectedOptions[0]?.text || '');
    if (control.matches('input, textarea')) return nombre + ', campo' + (control.required ? ' obligatorio' : '');
    if (control.matches('button')) {
      const pulsado = control.getAttribute('aria-pressed');
      return nombre + ', botón' + (pulsado === null ? '' : pulsado === 'true' ? ', activado' : ', desactivado');
    }
    return nombre + (control.matches('a') ? ', enlace' : '');
  }

  function vista() {
    const zona = zonaActiva();
    const titulo = zona.querySelector('h1, h2, h3');
    const resumen = zona.querySelector('.steps .current') || zona.querySelector('p, legend');
    return [titulo, resumen].filter(Boolean).map(textoLegible).filter(Boolean).join('. ');
  }

  function actualizarControles() {
    acceso.setAttribute('aria-pressed', String(activo));
    acceso.textContent = activo ? 'Desactivar narrador' : 'Activar narrador';
    pausa.hidden = !activo;
    pausa.textContent = enPausa ? 'Reanudar voz' : 'Pausar voz';
    const interruptor = ventana.querySelector('#narrador-activado');
    if (!interruptor) return;
    interruptor.checked = activo;
    ventana.querySelector('#narrador-leer').disabled = !activo;
    const pausaOpciones = ventana.querySelector('#narrador-pausa-opciones');
    pausaOpciones.disabled = !activo;
    pausaOpciones.textContent = pausa.textContent;
    const detenerOpciones = ventana.querySelector('#narrador-detener-opciones');
    if (detenerOpciones) detenerOpciones.disabled = !activo;
    ventana.querySelector('#narrador-estado').textContent = ultimoError ||
      (activo ? enPausa ? 'Narrador activo. Lectura pausada.' : 'Narrador activo.' : 'Narrador inactivo.');
  }

  function activar(encender) {
    if (!disponible) {
      toast('Este navegador no ofrece síntesis de voz. Puedes usar el lector de pantalla de tu dispositivo.');
      return;
    }
    activo = encender;
    if (enPausa) motor.resume();
    enPausa = false;
    ultimoError = '';
    actualizarControles();
    if (!activo) {
      detener();
      return;
    }
    const resumen = vista();
    const zona = zonaActiva();
    vistaAnterior = [location.hash, zona.id || zona.tagName, resumen].join('|');
    hablar('Narrador activado. ' + resumen);
  }

  function alternarPausa() {
    if (!activo) return;
    enPausa = !enPausa;
    if (enPausa) motor.pause();
    else {
      motor.resume();
      if (!motor.speaking) hablar(vista());
    }
    actualizarControles();
  }

  function anunciarCambios(cambios) {
    if (!activo) return;
    const titulo = vista();
    const zona = zonaActiva();
    const clave = [location.hash, zona.id || zona.tagName, titulo].join('|');
    const avisos = new Set();
    for (const cambio of cambios) {
      const objetivo = cambio.target.nodeType === Node.ELEMENT_NODE ? cambio.target : cambio.target.parentElement;
      const region = objetivo?.closest('[role="alert"], [role="status"], [aria-live="polite"], [aria-live="assertive"]');
      if (region && region.id !== 'narrador-estado') avisos.add(textoLegible(region));
    }
    if (clave !== vistaAnterior && titulo) {
      if (enPausa) detener();
      avisos.add(titulo);
    }
    vistaAnterior = clave;
    if (avisos.size) hablar([...avisos].filter(Boolean).join('. '));
  }

  let temporizadorDeAvisos = 0;
  let cambiosPendientes = [];
  function programarAviso(cambios = []) {
    cambiosPendientes.push(...cambios);
    window.clearTimeout(temporizadorDeAvisos);
    temporizadorDeAvisos = window.setTimeout(() => {
      const pendientes = cambiosPendientes;
      cambiosPendientes = [];
      anunciarCambios(pendientes);
    }, 100);
  }

  acceso.addEventListener('click', () => activar(!activo));
  pausa.addEventListener('click', alternarPausa);
  document.addEventListener('keydown', evento => {
    if (evento.defaultPrevented || evento.isComposing || !evento.altKey || evento.ctrlKey ||
        evento.metaKey || evento.shiftKey || evento.key.toLowerCase() !== 'n') return;
    evento.preventDefault();
    if (!evento.repeat) activar(!activo);
  });

  if (disponible) {
    // Algunos navegadores cargan sus voces después de la primera consulta.
    motor.getVoices();
    document.addEventListener('focusin', evento => {
      // El control de pausa conserva la frase que la persona quiere interrumpir.
      if (evento.target.matches('#narrador-pausa, #narrador-pausa-opciones, #narrador-detener-opciones')) return;
      if (activo && evento.target.matches('a, button, input, select, textarea, [tabindex="0"], summary')) {
        hablar(descripcion(evento.target));
      }
    });
    document.addEventListener('change', evento => {
      if (activo && evento.target.matches('select, input[type="checkbox"], input[type="radio"]') && evento.target.id !== 'narrador-activado') {
        hablar(descripcion(evento.target));
      }
    });
    document.addEventListener('keydown', evento => {
      if (activo && evento.key === 'Escape') detenerLectura();
    });
    const observadorPantalla = new MutationObserver(programarAviso);
    observadorPantalla.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['open', 'hidden', 'inert', 'class', 'aria-hidden', 'aria-expanded', 'aria-current', 'aria-selected', 'aria-pressed']
    });
    window.addEventListener('hashchange', () => programarAviso());
    window.addEventListener('popstate', () => programarAviso());
    window.addEventListener('pagehide', () => { if (activo) detener(); });
  }

  return function prepararOpciones(contenedor) {
    const seccion = document.createElement('section');
    seccion.setAttribute('aria-labelledby', 'narrador-titulo');
    seccion.innerHTML = '<h3 id="narrador-titulo">Narrador de voz</h3>';
    contenedor.append(seccion);
    if (!disponible) {
      seccion.insertAdjacentHTML('beforeend', '<p>Este navegador no ofrece síntesis de voz. Puedes usar el lector de pantalla de tu dispositivo.</p>');
      return;
    }
    seccion.insertAdjacentHTML('beforeend', `
      <label class="chip"><input type="checkbox" id="narrador-activado" aria-keyshortcuts="Alt+N"> Activar narrador</label>
      <p><kbd>Alt</kbd> + <kbd>N</kbd> activa o desactiva la voz desde cualquier pantalla. Usa Tab para escuchar los controles y Leer página para leer la ventana activa. Escape o Detener lectura interrumpen la voz.</p>
      <div class="narrador-ajustes">
        <label class="field"><span>Velocidad de lectura</span><select id="narrador-velocidad">
          <option value="0.75">Lenta (0,75×)</option><option value="1">Normal (1×)</option>
          <option value="1.25">Rápida (1,25×)</option><option value="1.5">Muy rápida (1,5×)</option>
        </select></label>
        <label class="field"><span>Volumen</span><select id="narrador-volumen">
          <option value="0.25">25 %</option><option value="0.5">50 %</option>
          <option value="0.75">75 %</option><option value="1">100 %</option>
        </select></label>
        <button class="button secondary" type="button" id="narrador-leer">Leer página</button>
        <button class="button secondary" type="button" id="narrador-pausa-opciones">Pausar voz</button>
      </div>
      <p id="narrador-estado" role="status"></p>`);
    const interruptor = seccion.querySelector('#narrador-activado');
    const boton = seccion.querySelector('#narrador-leer');
    const ritmo = seccion.querySelector('#narrador-velocidad');
    const nivel = seccion.querySelector('#narrador-volumen');
    ritmo.value = String(velocidad);
    nivel.value = String(volumen);
    ritmo.onchange = () => { velocidad = Number(ritmo.value); };
    nivel.onchange = () => { volumen = Number(nivel.value); };
    interruptor.onchange = () => activar(interruptor.checked);
    seccion.querySelector('#narrador-pausa-opciones').onclick = alternarPausa;
    seccion.querySelector('#narrador-pausa-opciones').insertAdjacentHTML('afterend',
      '<button class="button secondary" type="button" id="narrador-detener-opciones">Detener lectura</button>');
    seccion.querySelector('#narrador-detener-opciones').onclick = detenerLectura;
    actualizarControles();
    boton.onclick = () => {
      if (enPausa) {
        motor.resume();
        enPausa = false;
        actualizarControles();
      }
      let zona = zonaActiva();
      if (ventana.open && zona.querySelector('#narrador-activado')) {
        ventana.close();
        zona = principal;
        principal.focus({ preventScroll: true });
      }
      vistaAnterior = [location.hash, zona.id || zona.tagName, vista()].join('|');
      hablar(textoLegible(zona) || 'Esta ventana no tiene contenido para leer.');
    };
  };
})();
