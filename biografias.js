let personas = [];
const crearFiltros = () => ({
  persona: '',
  genero: [],
  ano: [],
  nacimiento: [],
  primarios: [],
  secundarios: [],
  superiores: [],
  trabajo: [],
  gimnasia: [],
  formo_parte_de: [],
  militancia: [],
  ccdd: [],
  victima: []
});
let filtros = crearFiltros();
let filtrosAplicados = crearFiltros();

const mapProvincias = {
  'buenos-aires': 'Buenos Aires',
  caba: 'CABA',
  'san-luis': 'San Luis',
  'santa-fe': 'Santa Fe',
  tucuman: 'Tucumán',
  cordoba: 'Córdoba'
};
const ordenProvincias = Object.keys(mapProvincias);
const collatorEspanol = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const camposArray = [
  'primarios',
  'secundarios',
  'superiores',
  'trabajo',
  'militancia',
  'gimnasia',
  'formo_parte_de',
  'ccdd'
];

const superioresRenombrados = new Map([
  ['Medicina FCM', 'Medicina (UNLP)'],
  ['Medicina FCM UNLP', 'Medicina (UNLP)'],
  ['Arquitectura FAU', 'Arquitectura (UNLP)'],
  ['Arquitectura FAU UNLP', 'Arquitectura (UNLP)'],
  ['Abogacía FCJyS', 'Derecho (UNLP)'],
  ['Derecho FCJyS', 'Derecho (UNLP)'],
  ['Derecho FCJyS UNLP', 'Derecho (UNLP)'],
  ['Psicología UNLP', 'Psicología (UNLP)'],
  ['Psicología FaHCE', 'Psicología (UNLP)'],
  ['Economía FCE', 'Económicas (UNLP)'],
  ['FaHCE', 'Humanidades (UNLP)'],
  ['Odontología FOLP', 'Odontología (UNLP)'],
  ['Ciencias Veterinarias FCV UNLP', 'Veterinaria (UNLP)'],
  ['Abadía de San Benito', 'Abadia de San Benito (CABA)'],
  ['Conservatorio Gilardo Gilardi', 'Conservatorio de Música "Gilardo Gilardi" (La Plata)']
]);

const grid = document.getElementById('grid');
const sidebar = document.querySelector('[data-filtros-biografias]');
const estadoResultados = document.getElementById('estado-resultados');
const enDetalle = grid.classList.contains('bio-resultados-laterales');
const resumenFiltros = document.createElement('section');
resumenFiltros.className = 'resumen-filtros';
resumenFiltros.hidden = true;
resumenFiltros.setAttribute('aria-label', 'Filtros aplicados');
resumenFiltros.innerHTML = '<p><strong>Filtros aplicados</strong></p><ul></ul>';
grid.before(resumenFiltros);

function activarFiltrosAvanzados() {
  const filtrosAvanzados = document.getElementById('filtros-avanzados');
  const breakpointFiltros = window.matchMedia('(max-width: 900px)');
  const actualizarFiltros = () => {
    filtrosAvanzados.open = !breakpointFiltros.matches;
  };

  actualizarFiltros();
  breakpointFiltros.addEventListener('change', actualizarFiltros);
  document.addEventListener('click', event => {
    if (breakpointFiltros.matches && filtrosAvanzados.open && !filtrosAvanzados.contains(event.target)) {
      filtrosAvanzados.open = false;
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && breakpointFiltros.matches) filtrosAvanzados.open = false;
  });
}

function normalizarTextoFiltro(valor) {
  return (valor || '')
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function combinarMetadatosFiltros(data = [], filtrosMeta = []) {
  const metaPorId = new Map();

  if (Array.isArray(filtrosMeta)) {
    filtrosMeta.forEach(item => {
      if (item && item.id) metaPorId.set(item.id, item);
    });
  }

  return data.map(persona => {
    const meta = metaPorId.get(persona.id);
    if (!meta) {
      return {
        ...persona,
        ...Object.fromEntries(camposArray.map(campo => [campo, []])),
        victima: '',
        genero: '',
        provincia: '',
        nacimiento: '',
        ano: ''
      };
    }

    const fusionada = { ...persona };
    camposArray.forEach(campo => {
      fusionada[campo] = Array.isArray(meta[campo]) ? meta[campo] : [];
    });

    fusionada.victima = meta.victima || '';
    fusionada.genero = meta.genero || '';
    fusionada.provincia = typeof meta.provincia === 'string' ? meta.provincia.trim() : '';
    fusionada.nacimiento = typeof meta.nacimiento === 'string' ? meta.nacimiento.trim() : '';
    fusionada.nacimiento_planilla = meta.nacimiento_planilla || '';
    fusionada.ano = meta.ano === null || meta.ano === undefined ? '' : String(meta.ano).trim();

    return fusionada;
  });
}

function valorOpcion(opcion) {
  return typeof opcion === 'string' ? opcion : JSON.stringify([opcion.group, opcion.label]);
}

function compararEnEspanol(a, b) {
  return collatorEspanol.compare(a.trim(), b.trim());
}

function coincideArray(persona, campo, valoresFiltro) {
  if (!valoresFiltro.length) return true;
  const valoresPersona = Array.isArray(persona[campo]) ? persona[campo] : [];
  const normalizadosPersona = new Set(valoresPersona.map(v => normalizarTextoFiltro(valorOpcion(v))));
  return valoresFiltro.some(v => normalizadosPersona.has(normalizarTextoFiltro(v)));
}

function coincideNacimiento(persona, valoresFiltro) {
  return valoresFiltro.some(lugar => {
    try {
      const [provincia, nacimiento] = JSON.parse(lugar);
      return persona.provincia === provincia &&
        (!nacimiento || persona.nacimiento === nacimiento || persona.nacimiento_planilla === nacimiento);
    } catch {
      return false;
    }
  });
}

const coincidencias = {
  nacimiento: coincideNacimiento,
  ano: (persona, valores) => valores.includes(persona.ano),
  ...Object.fromEntries(camposArray.map(campo => [
    campo, (persona, valores) => coincideArray(persona, campo, valores)
  ])),
  victima: (persona, valores) => valores.includes(persona.victima),
  genero: (persona, valores) => valores.includes(persona.genero)
};

function cargarJson(url) {
  return fetch(url).then(respuesta => {
    if (!respuesta.ok) {
      throw new Error(`No se pudo cargar ${url}: HTTP ${respuesta.status}`);
    }
    return respuesta.json();
  });
}

Promise.all([
  cargarJson('biografias.json'),
  cargarJson('biografias_filtros.json'),
  fetch('biografias-sidebar.html').then(respuesta => {
    if (!respuesta.ok) throw new Error(`No se pudieron cargar los filtros: HTTP ${respuesta.status}`);
    return respuesta.text();
  })
])
  .then(([data, filtrosMeta, controles]) => {
    sidebar.insertAdjacentHTML('afterbegin', controles);
    activarFiltrosAvanzados();
    sidebar.querySelector('.btn-buscar').addEventListener('click', aplicarFiltros);
    sidebar.querySelector('.btn-reset').addEventListener('click', resetearFiltros);
    personas = combinarMetadatosFiltros(data, filtrosMeta);
    inicializarFiltros(filtrosMeta, personas);
    restaurarFiltrosDesdeUrl();
    aplicarFiltros();
    grid.setAttribute('aria-busy', 'false');
  })
  .catch(err => {
    console.error('Error al cargar archivos de datos:', err);
    grid.replaceChildren();
    grid.setAttribute('aria-busy', 'false');
    estadoResultados.textContent = 'No se pudieron cargar los filtros. Probá recargar la página.';
  });

function crearOpcionesDeArray(metadatos, campo) {
  const opciones = new Map();
  metadatos.forEach(item => {
    (Array.isArray(item[campo]) ? item[campo] : []).forEach(opcion => {
      const value = valorOpcion(opcion);
      const clave = normalizarTextoFiltro(value);
      if (clave && !opciones.has(clave)) {
        const datos = typeof opcion === 'string' ? { label: opcion } : opcion;
        opciones.set(clave, { ...datos, value });
      }
    });
  });
  return [...opciones.values()];
}

function inicializarFiltros(explicitData = [], personasConDatos = []) {
  const metadatos = Array.isArray(explicitData) ? explicitData : [];

  // Persona select (single select, no counter)
  poblarSelectPersona(personasConDatos);

  // Nacimiento (lugar de nacimiento con provincia)
  const localidadesPorProvincia = new Map();
  metadatos.forEach(item => {
    const provincia = typeof item.provincia === 'string' ? item.provincia.trim() : '';
    if (!mapProvincias[provincia]) return;
    if (!localidadesPorProvincia.has(provincia)) {
      localidadesPorProvincia.set(provincia, new Map());
    }
    const localidades = localidadesPorProvincia.get(provincia);
    for (const nacimiento of [item.nacimiento, item.nacimiento_planilla]) {
      if (!nacimiento || (provincia !== 'caba' && nacimiento === mapProvincias[provincia])) continue;
      const value = JSON.stringify([provincia, nacimiento]);
      localidades.set(value, { value, label: nacimiento });
    }
  });
  const lugares = [];
  ordenProvincias.forEach(provincia => {
    const opciones = localidadesPorProvincia.get(provincia);
    if (!opciones) return;
    const group = mapProvincias[provincia];
    if (provincia !== 'caba') {
      lugares.push({ value: JSON.stringify([provincia, '']), label: group, group });
    }
    const localidades = [...opciones.values()].sort((a, b) => compararEnEspanol(a.label, b.label));
    localidades.forEach(localidad => {
      lugares.push({ ...localidad, group });
    });
  });
  poblarMultiselect('filtro-nacimiento', lugares, 'nacimiento');

  // Año de nacimiento
  const anosUnicos = new Set(metadatos.map(item => item.ano).filter(Boolean));
  const anos = Array.from(anosUnicos, ano => ({
    value: ano,
    label: ano
  }));
  poblarMultiselect('filtro-ano', anos, 'ano', (a, b) => Number(a.value) - Number(b.value));

  const ordenColegios = ['CABA', 'PBA', 'Tucumán'];
  const posicionGrupo = grupo => {
    const posicion = ordenColegios.indexOf(grupo);
    return posicion < 0 ? ordenColegios.length : posicion;
  };
  const compararColegios = (a, b) =>
    posicionGrupo(a.group) - posicionGrupo(b.group) ||
    compararEnEspanol(a.group, b.group) ||
    compararEnEspanol(a.label, b.label);
  camposArray.forEach(campo => {
    const opciones = crearOpcionesDeArray(metadatos, campo);
    const comparador = ['primarios', 'secundarios'].includes(campo) ? compararColegios : null;
    poblarMultiselect(`filtro-${campo}`, opciones, campo, comparador);
  });

  const victimas = new Set(metadatos.map(item => item.victima).filter(Boolean));
  poblarMultiselect('filtro-victima', [...victimas].map(value => ({ value, label: value })), 'victima');

  const generos = new Set(metadatos.map(item => item.genero).filter(Boolean));
  const generosOpciones = Array.from(generos, value => ({
    value,
    label: value === 'femenino' ? 'Femenino' : 'Masculino'
  }));
  poblarMultiselect('filtro-genero', generosOpciones, 'genero');
}

function poblarSelectPersona(personasConDatos) {
  const select = document.getElementById('filtro-persona');
  if (!select) return;

  const opciones = personasConDatos
    .map(persona => ({
      value: persona.id,
      label: persona.nombre.trim()
    }))
    .sort((a, b) => compararEnEspanol(a.label, b.label));

  const placeholder = select.options[0];
  select.replaceChildren(placeholder);
  opciones.forEach(opcion => {
    const option = document.createElement('option');
    option.value = opcion.value;
    option.textContent = opcion.label;
    select.appendChild(option);
  });

  select.dataset.filterKey = 'persona';
  select.disabled = opciones.length === 0;
  if (select.disabled) placeholder.textContent = 'Sin datos';

  select.addEventListener('change', () => {
    filtros.persona = select.value;
  });
}

function poblarMultiselect(multiselectId, opciones, filterKey, comparador = null) {
  const multiselect = document.getElementById(multiselectId);
  if (!multiselect) return;

  const trigger = multiselect.querySelector('.multiselect-trigger');
  const panel = multiselect.querySelector('.multiselect-panel');
  const optionsList = multiselect.querySelector('.multiselect-options');
  const placeholder = multiselect.querySelector('.multiselect-placeholder');
  const searchInput = multiselect.querySelector('.multiselect-search input');

  // Sort options
  const listaOpciones = opciones
    .filter(opcion => opcion.value && opcion.label.trim());

  if (comparador || !listaOpciones.some(opcion => opcion.group)) {
    listaOpciones.sort(comparador || ((a, b) =>
      compararEnEspanol(a.label, b.label)
    ));
  }

  // Render options
  optionsList.innerHTML = '';
  const grupos = new Map();
  listaOpciones.forEach((opcion, indice) => {
    const li = document.createElement('li');
    li.className = 'multiselect-option';
    li.dataset.value = opcion.value;
    li.dataset.filterKey = filterKey;
    li.dataset.label = opcion.label;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = opcion.value;
    checkbox.id = `${filterKey}-opcion-${indice}`;

    const label = document.createElement('label');
    label.htmlFor = checkbox.id;
    label.textContent = opcion.label;

    li.appendChild(checkbox);
    li.appendChild(label);

    if (opcion.group) {
      if (!grupos.has(opcion.group)) {
        const grupo = document.createElement('ul');
        grupo.className = 'multiselect-optgroup';
        const grupoLabel = document.createElement('li');
        grupoLabel.className = 'multiselect-optgroup-label';
        grupoLabel.textContent = opcion.group;
        grupo.appendChild(grupoLabel);
        grupos.set(opcion.group, grupo);
        optionsList.appendChild(grupo);
      }
      grupos.get(opcion.group).appendChild(li);
    } else {
      optionsList.appendChild(li);
    }
  });

  multiselect.dataset.filterKey = filterKey;
  trigger.disabled = listaOpciones.length === 0;
  if (trigger.disabled) placeholder.textContent = 'Sin datos';

  // Event listeners
  let isOpen = false;

  function openPanel() {
    if (trigger.disabled) return;
    isOpen = true;
    trigger.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    searchInput.focus();

    // Prevent body scroll on mobile
    if (window.innerWidth <= 900) {
      document.body.style.overflow = 'hidden';
      // Add a close button for mobile if it doesn't exist
      if (!panel.querySelector('.multiselect-close')) {
        const closeBtn = document.createElement('button');
        closeBtn.className = 'multiselect-close';
        closeBtn.type = 'button';
        closeBtn.innerHTML = 'Listo';
        closeBtn.addEventListener('click', closePanel);
        panel.insertBefore(closeBtn, panel.firstChild);
      }
    }
  }

  function closePanel() {
    isOpen = false;
    trigger.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    searchInput.value = '';
    filterOptions('');

    // Restore body scroll
    document.body.style.overflow = '';
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) closePanel();
    else openPanel();
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (isOpen && !multiselect.contains(e.target)) {
      closePanel();
    }
  });

  // Keyboard navigation
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isOpen) closePanel();
      else openPanel();
    } else if (e.key === 'Escape') {
      closePanel();
    }
  });

  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePanel();
      trigger.focus();
    }
  });

  // Search filter
  function filterOptions(query) {
    const normalizedQuery = normalizarTextoFiltro(query);
    optionsList.querySelectorAll('.multiselect-option').forEach(opcion => {
      const texto = normalizarTextoFiltro(opcion.dataset.label);
      const grupo = opcion.closest('.multiselect-optgroup');
      const nombreGrupo = normalizarTextoFiltro(grupo?.firstElementChild.textContent);
      opcion.style.display = texto.includes(normalizedQuery) || nombreGrupo.includes(normalizedQuery)
        ? '' : 'none';
    });
    optionsList.querySelectorAll('.multiselect-optgroup').forEach(grupo => {
      const visibles = [...grupo.querySelectorAll('.multiselect-option')]
        .some(opcion => opcion.style.display !== 'none');
      grupo.style.display = visibles ? '' : 'none';
    });
  }

  searchInput.addEventListener('input', (e) => {
    filterOptions(e.target.value);
  });

  // Checkbox changes
  optionsList.addEventListener('change', (e) => {
    if (e.target.type === 'checkbox') {
      const li = e.target.closest('.multiselect-option');
      const value = li.dataset.value;
      const selected = e.target.checked;

      li.dataset.selected = selected;

      if (selected) {
        if (!filtros[filterKey].includes(value)) {
          filtros[filterKey].push(value);
        }
      } else {
        filtros[filterKey] = filtros[filterKey].filter(v => v !== value);
      }

      updateTriggerDisplay(multiselect, filterKey);
    }
  });

  // Initialize trigger display
  updateTriggerDisplay(multiselect, filterKey);
}

function updateTriggerDisplay(multiselect, filterKey) {
  const trigger = multiselect.querySelector('.multiselect-trigger');
  const placeholder = multiselect.querySelector('.multiselect-placeholder');
  const countEl = trigger.querySelector('.multiselect-count');

  const selectedValues = filtros[filterKey] || [];
  const count = selectedValues.length;

  // Remove existing count badge (legacy)
  if (countEl) countEl.remove();

  if (count === 0) {
    placeholder.textContent = '-- Todos --';
    placeholder.style.display = 'inline';
  } else {
    placeholder.textContent = '';
    placeholder.style.display = 'none';
  }

  // Add/update tags
  let tagsContainer = trigger.querySelector('.multiselect-tags');
  if (!tagsContainer) {
    tagsContainer = document.createElement('div');
    tagsContainer.className = 'multiselect-tags';
    trigger.insertBefore(tagsContainer, trigger.querySelector('.multiselect-trigger-content'));
  }
  tagsContainer.innerHTML = '';

  const optionsList = multiselect.querySelector('.multiselect-options');
  selectedValues.forEach(value => {
    const option = optionsList.querySelector(`[data-value="${CSS.escape(value)}"]`);
    if (option) {
      const label = option.dataset.label;
      const tag = document.createElement('span');
      tag.className = 'multiselect-tag';
      tag.innerHTML = '<button type="button" tabindex="-1"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>';
      tag.prepend(document.createTextNode(label));
      const boton = tag.querySelector('button');
      boton.setAttribute('aria-label', `Quitar ${label}`);

      boton.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const checkbox = option.querySelector('input[type="checkbox"]');
        if (checkbox && checkbox.checked) {
          checkbox.checked = false;
          checkbox.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });

      tagsContainer.appendChild(tag);
    }
  });
}

function serializarFiltros() {
  const parametros = new URLSearchParams();
  Object.entries(filtrosAplicados).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      if (value.length > 0) {
        value.forEach(v => parametros.append(key, v));
      }
    } else if (value) {
      parametros.set(key, value);
    }
  });
  return parametros.toString();
}

function restaurarFiltrosDesdeUrl() {
  const query = new URLSearchParams(window.location.search);
  const parametros = enDetalle ? new URLSearchParams(query.get('filtros') || '') : query;

  // Restore single-value filters
  ['persona'].forEach(key => {
    const valor = parametros.get(key);
    if (valor !== null) {
      const select = document.querySelector(`[data-filter-key="${key}"]`);
      if (select && Array.from(select.options).some(option => option.value === valor)) {
        filtros[key] = valor;
        select.value = valor;
      }
    }
  });

  // Restore multiselect filters
  const multiselectKeys = Object.keys(coincidencias);
  multiselectKeys.forEach(key => {
    const valores = parametros.getAll(key);
    if (valores.length > 0) {
      const multiselect = document.getElementById(`filtro-${key}`);
      if (multiselect) {
        const optionsList = multiselect.querySelector('.multiselect-options');
        valores.forEach(seleccion => {
          const valor = actualizarValorGuardado(key, seleccion);
          const option = optionsList.querySelector(`[data-value="${CSS.escape(valor)}"]`);
          if (option) {
            const checkbox = option.querySelector('input[type="checkbox"]');
            checkbox.checked = true;
            option.dataset.selected = 'true';
            if (!filtros[key].includes(valor)) {
              filtros[key].push(valor);
            }
          }
        });
        updateTriggerDisplay(multiselect, key);
      }
    }
  });
}

function actualizarValorGuardado(campo, valor) {
  if (campo === 'gimnasia' && valor === 'Socio patrimonial') return 'Socio/a patrimonial';
  if (campo === 'superiores') return superioresRenombrados.get(valor) || valor;
  if (campo === 'victima') {
    const antes = valor.match(/^(ASESINADO|DESAPARECIDO) (\d{4})$/);
    if (antes) return `${antes[2]} - ${antes[1] === 'ASESINADO' ? 'Asesinato' : 'Desaparición'}`;
  }
  return valor;
}

function actualizarUrlFiltros() {
  const query = serializarFiltros();
  const url = new URL(window.location.href);
  if (enDetalle) {
    if (query) url.searchParams.set('filtros', query);
    else url.searchParams.delete('filtros');
    document.querySelectorAll('.bio-nav a, .bio-back-link[href^="biografias.html"]').forEach(enlace => {
      const destino = new URL(enlace.href);
      if (destino.pathname === url.pathname) {
        if (query) destino.searchParams.set('filtros', query);
        else destino.searchParams.delete('filtros');
      } else {
        destino.search = query;
      }
      enlace.href = destino.href;
    });
  } else {
    url.search = query;
  }
  window.history.replaceState(null, '', url);
}

function enlaceDetalle(persona) {
  const parametros = new URLSearchParams({ id: persona.id });
  const query = serializarFiltros();
  if (query) parametros.set('filtros', query);
  return `detalle.html?${parametros}`;
}

function render(lista) {
  grid.innerHTML = '';
  grid.hidden = lista.length === 0 || (enDetalle && !serializarFiltros());
  const tpl = document.getElementById('card-template');
  const listaOrdenada = [...lista].sort((a, b) =>
    compararEnEspanol(a.nombre, b.nombre)
  );
  if (enDetalle) {
    const idActual = new URLSearchParams(window.location.search).get('id');
    if (!grid.hidden) listaOrdenada.forEach(persona => {
      const item = document.createElement('li');
      const enlace = document.createElement('a');
      enlace.textContent = persona.nombre.trim();
      enlace.href = enlaceDetalle(persona);
      if (persona.id === idActual) enlace.setAttribute('aria-current', 'page');
      item.appendChild(enlace);
      grid.appendChild(item);
    });
    estadoResultados.textContent = `${lista.length} de ${personas.length} biografías.`;
    return;
  }
  listaOrdenada.forEach((p, index) => {
    const card = tpl.content.cloneNode(true);
    const img = card.querySelector('img');
    const h3 = card.querySelector('h3');
    const link = card.querySelector('.card-click');
    const fotoOriginal = p.foto.replace(/\\/g, '/');
    const esWebP = /\.webp$/i.test(fotoOriginal);
    const fotoMiniatura = p.foto_miniatura || (esWebP
      ? fotoOriginal
      : `fotos/optimizadas/${p.id}-600.jpg`);

    img.src = fotoMiniatura;
    if (p.retrato_completo) img.classList.add('card-retrato-completo');
    img.loading = index < 4 ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.width = 600;
    img.height = 600;
    img.alt = '';
    if (index === 0) img.fetchPriority = 'high';
    h3.textContent = p.nombre.trim();
    link.href = enlaceDetalle(p);
    grid.appendChild(card);
  });
  estadoResultados.textContent = lista.length
    ? `${lista.length} de ${personas.length} biografías.`
    : `0 de ${personas.length} biografías. No se encontraron biografías con esos filtros.`;
}

function filtrarPersonas(campoExcluido) {
  const camposActivos = Object.keys(coincidencias).filter(campo =>
    campo !== campoExcluido && filtrosAplicados[campo].length > 0
  );
  return personas.filter(persona =>
    (!filtrosAplicados.persona || persona.id === filtrosAplicados.persona) &&
    camposActivos.every(campo => coincidencias[campo](persona, filtrosAplicados[campo]))
  );
}

function actualizarConteosDeOpciones() {
  document.querySelectorAll('.multiselect[data-filter-key]').forEach(multiselect => {
    const campo = multiselect.dataset.filterKey;
    const candidatas = filtrarPersonas(campo);
    multiselect.querySelectorAll('.multiselect-option').forEach(opcion => {
      const valores = [opcion.dataset.value];
      const cantidad = candidatas.filter(persona => coincidencias[campo](persona, valores)).length;
      opcion.querySelector('label').textContent = `${opcion.dataset.label} (${cantidad})`;
    });
  });
}

function mostrarFiltrosAplicados() {
  const lista = resumenFiltros.querySelector('ul');
  lista.replaceChildren();

  for (const [campo, seleccion] of Object.entries(filtrosAplicados)) {
    if (!seleccion.length) continue;
    const control = document.getElementById(`filtro-${campo}`);
    let categoria = 'Biografía';
    let valores;

    if (campo === 'persona') {
      valores = [control.selectedOptions[0].textContent];
    } else {
      categoria = control.closest('.bloque-filtro').querySelector('label').textContent;
      valores = seleccion.map(valor => {
        const opcion = control.querySelector(`[data-value="${CSS.escape(valor)}"]`);
        const grupo = opcion.closest('.multiselect-optgroup')?.firstElementChild.textContent;
        return grupo && grupo !== opcion.dataset.label
          ? `${opcion.dataset.label} (${grupo})`
          : opcion.dataset.label;
      });
    }

    const item = document.createElement('li');
    const etiqueta = document.createElement('strong');
    etiqueta.textContent = categoria;
    item.append(etiqueta, ` · ${valores.join(', ')}`);
    lista.appendChild(item);
  }
  resumenFiltros.hidden = !lista.childElementCount;
}

function aplicarFiltros() {
  filtrosAplicados = Object.fromEntries(Object.entries(filtros).map(([campo, seleccion]) =>
    [campo, Array.isArray(seleccion) ? [...seleccion] : seleccion]
  ));
  mostrarFiltrosAplicados();
  render(filtrarPersonas());
  actualizarConteosDeOpciones();
  actualizarUrlFiltros();
}

function resetearFiltros() {
  filtros = crearFiltros();

  // Reset persona select
  const selectPersona = document.getElementById('filtro-persona');
  if (selectPersona) selectPersona.value = '';

  // Reset all multiselects
  document.querySelectorAll('.multiselect').forEach(multiselect => {
    const filterKey = multiselect.dataset.filterKey;
    const optionsList = multiselect.querySelector('.multiselect-options');
    const checkboxes = optionsList.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => {
      cb.checked = false;
      cb.closest('.multiselect-option').dataset.selected = 'false';
    });
    updateTriggerDisplay(multiselect, filterKey);
  });

  aplicarFiltros();
}
