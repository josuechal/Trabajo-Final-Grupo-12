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

  function detener() {
    lectura++;
    motor?.cancel();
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
    if (!activo || !texto.trim()) return;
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
      frase.onend = siguiente;
      frase.onerror = evento => {
        if (turno !== lectura || ['canceled', 'interrupted'].includes(evento.error)) return;
        activo = false;
        detener();
        ultimoError = 'No se pudo reproducir la voz. Revisa las voces instaladas y vuelve a activar el narrador.';
        const control = document.querySelector('#narrador-activado');
        if (control && ventana.open) {
          control.checked = false;
          document.querySelector('#narrador-leer').disabled = true;
          document.querySelector('#narrador-estado').textContent = ultimoError;
        } else {
          toast(ultimoError);
        }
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
    const titulo = ventana.open ? ventana.querySelector('#modal-title') : principal.querySelector('h1, h2, h3');
    return titulo ? textoLegible(titulo) : '';
  }

  function anunciarCambios(cambios) {
    if (!activo) return;
    const titulo = vista();
    const clave = [location.hash, ventana.open, titulo].join('|');
    const avisos = new Set();
    for (const cambio of cambios) {
      const region = cambio.target.closest('[role="alert"], #toast');
      if (region) avisos.add(textoLegible(region));
    }
    if (clave !== vistaAnterior && titulo) avisos.add(titulo);
    vistaAnterior = clave;
    if (avisos.size) hablar([...avisos].filter(Boolean).join('. '));
  }

  if (disponible) {
    document.addEventListener('focusin', evento => {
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
      if (activo && evento.key === 'Escape') detener();
    });
    const observador = new MutationObserver(anunciarCambios);
    observador.observe(principal, { childList: true, subtree: true });
    observador.observe(ventana, { attributes: true, attributeFilter: ['open'] });
    observador.observe(document.querySelector('#modal-content'), { childList: true, subtree: true });
    observador.observe(document.querySelector('#toast'), { childList: true });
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
      <label class="chip"><input type="checkbox" id="narrador-activado"> Activar narrador</label>
      <p>Al navegar con Tab, escucharás los nombres de los controles. Para escuchar el contenido de la página, elige «Leer página». Pulsa Escape para detener la lectura.</p>
      <button class="button secondary" type="button" id="narrador-leer">Leer página</button>
      <p id="narrador-estado" role="status"></p>`);
    const interruptor = seccion.querySelector('#narrador-activado');
    const boton = seccion.querySelector('#narrador-leer');
    const estado = seccion.querySelector('#narrador-estado');
    interruptor.checked = activo;
    boton.disabled = !activo;
    estado.textContent = ultimoError;
    interruptor.onchange = () => {
      activo = interruptor.checked;
      boton.disabled = !activo;
      estado.textContent = ultimoError = '';
      if (activo) {
        vistaAnterior = [location.hash, ventana.open, vista()].join('|');
        hablar('Narrador activado. Usa Tab para recorrer los controles.');
      } else {
        detener();
      }
    };
    boton.onclick = () => {
      ventana.close();
      principal.focus({ preventScroll: true });
      // La lectura solicitada ya incluye el título anunciado al cerrar la ventana.
      vistaAnterior = [location.hash, false, vista()].join('|');
      hablar(textoLegible(principal) || 'Esta página no tiene contenido para leer.');
    };
  };
})();
