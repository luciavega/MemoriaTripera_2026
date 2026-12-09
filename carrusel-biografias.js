(() => {
  const galeria = document.getElementById('retratos-inicio');
  const carrusel = galeria.closest('.carrusel-biografias');
  const plantilla = carrusel.querySelector('template');
  const controles = carrusel.querySelector('.carrusel-controles');
  const anterior = controles.querySelector('[data-carrusel-anterior]');
  const siguiente = controles.querySelector('[data-carrusel-siguiente]');
  const estado = carrusel.querySelector('.carrusel-estado');
  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  function actualizarFlechas() {
    anterior.setAttribute('aria-disabled', String(galeria.scrollLeft <= 1));
    siguiente.setAttribute('aria-disabled', String(galeria.scrollLeft + galeria.clientWidth >= galeria.scrollWidth - 1));
  }

  function desplazarVista(boton, direccion) {
    if (boton.getAttribute('aria-disabled') === 'true') return;
    const espacio = parseFloat(getComputedStyle(galeria).columnGap);
    galeria.scrollBy({
      left: direccion * (galeria.clientWidth + espacio),
      behavior: movimientoReducido.matches ? 'auto' : 'smooth'
    });
    if (movimientoReducido.matches) actualizarFlechas();
  }

  function cargarRetratos() {
    const imagenes = galeria.querySelectorAll('img[data-src]');
    if (!('IntersectionObserver' in window)) {
      imagenes.forEach(imagen => {
        imagen.loading = 'lazy';
        imagen.src = imagen.dataset.src;
      });
      return;
    }

    const observador = new IntersectionObserver(entradas => {
      entradas.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        target.src = target.dataset.src;
        observador.unobserve(target);
      });
    }, { root: galeria, threshold: 0.01 });
    imagenes.forEach(imagen => observador.observe(imagen));
  }

  galeria.addEventListener('keydown', evento => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(evento.key)) return;
    if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    evento.preventDefault();

    const tarjeta = evento.target.closest('.carrusel-tarjeta');
    if (tarjeta) {
      const destino = {
        ArrowLeft: tarjeta.previousElementSibling,
        ArrowRight: tarjeta.nextElementSibling,
        Home: galeria.firstElementChild,
        End: galeria.lastElementChild
      };
      destino[evento.key]?.focus();
      return;
    }

    if (evento.key === 'Home' || evento.key === 'End') {
      galeria.scrollLeft = evento.key === 'Home' ? 0 : galeria.scrollWidth;
      actualizarFlechas();
    } else if (evento.key === 'ArrowLeft') {
      desplazarVista(anterior, -1);
    } else {
      desplazarVista(siguiente, 1);
    }
  });

  anterior.addEventListener('click', () => desplazarVista(anterior, -1));
  siguiente.addEventListener('click', () => desplazarVista(siguiente, 1));
  galeria.addEventListener('scroll', actualizarFlechas, { passive: true });

  estado.hidden = false;
  fetch('./biografias.json')
    .then(respuesta => {
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      return respuesta.json();
    })
    .then(personas => {
      if (!personas.length) throw new Error('El catálogo está vacío.');
      const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
      personas.sort((a, b) => collator.compare(a.nombre.trim(), b.nombre.trim()));

      const tarjetas = document.createDocumentFragment();
      personas.forEach(persona => {
        const tarjeta = plantilla.content.firstElementChild.cloneNode(true);
        tarjeta.href = `./detalle.html?id=${encodeURIComponent(persona.id)}`;
        tarjeta.querySelector('figcaption').textContent = persona.nombre.trim();
        const fotoOriginal = persona.foto.replace(/\\/g, '/');
        tarjeta.querySelector('img').dataset.src = persona.foto_miniatura || (/\.webp$/i.test(fotoOriginal)
          ? fotoOriginal
          : `fotos/optimizadas/${persona.id}-600.jpg`);
        tarjetas.appendChild(tarjeta);
      });
      galeria.appendChild(tarjetas);
      galeria.hidden = false;
      controles.hidden = false;
      estado.hidden = true;
      actualizarFlechas();
      window.addEventListener('resize', actualizarFlechas);
      cargarRetratos();
    })
    .catch(error => {
      console.error('Error al cargar los retratos de Inicio:', error);
      estado.textContent = 'No se pudieron cargar los retratos.';
      carrusel.querySelector('.carrusel-alternativa').hidden = false;
    });
})();
