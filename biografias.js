let personas = [];
let filtros = {
  persona: '',
  nacimiento: [],
  ano: [],
  primarios: [],
  secundarios: [],
  superiores: [],
  militancia: [],
  deporte: [],
  instituciones: [],
  ccdd: [],
  victima: [],
  genero: []
};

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
  'militancia',
  'deporte',
  'instituciones',
  'ccdd'
];

const grid = document.getElementById('grid');
const botonReset = document.querySelector('.btn-reset');
const filtrosAvanzados = document.getElementById('filtros-avanzados');

if (filtrosAvanzados) {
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
        tipo_victima: '',
        provincia: '',
        nacimiento: '',
        ano: ''
      };
    }

    const fusionada = { ...persona };
    camposArray.forEach(campo => {
      fusionada[campo] = Array.isArray(meta[campo]) ? meta[campo] : [];
    });

    fusionada.tipo_victima = typeof meta.tipo_victima === 'string' ? meta.tipo_victima : '';
    fusionada.provincia = typeof meta.provincia === 'string' ? meta.provincia.trim() : '';
    fusionada.nacimiento = typeof meta.nacimiento === 'string' ? meta.nacimiento.trim() : '';
    fusionada.ano = meta.ano === null || meta.ano === undefined ? '' : String(meta.ano).trim();

    return fusionada;
  });
}

function normalizarCategoriaVictima(valor) {
  const categoria = normalizarTextoFiltro(valor);
  const categorias = {
    asesinado: 'asesinado',
    asesinada: 'asesinado',
    desaparecido: 'desaparecido',
    desaparecida: 'desaparecido',
    'detenido desaparecido': 'detenido desaparecido',
    'detenida desaparecida': 'detenido desaparecido'
  };
  return categorias[categoria] || categoria;
}

function extraerGenero(valor) {
  const texto = normalizarTextoFiltro(valor);
  if (texto.includes('detenida') || texto.includes('asesinada') || texto.includes('desaparecida')) {
    return 'femenino';
  }
  if (texto.includes('detenido') || texto.includes('asesinado') || texto.includes('desaparecido')) {
    return 'masculino';
  }
  return '';
}

function compararEnEspanol(a, b) {
  return collatorEspanol.compare(a.trim(), b.trim());
}

function coincideArray(persona, campo, valoresFiltro) {
  if (!valoresFiltro.length) return true;
  const valoresPersona = Array.isArray(persona[campo]) ? persona[campo] : [];
  const normalizadosPersona = new Set(valoresPersona.map(v => normalizarTextoFiltro(v)));
  return valoresFiltro.some(v => normalizadosPersona.has(normalizarTextoFiltro(v)));
}

function coincideVictima(persona, valoresFiltro) {
  if (!valoresFiltro.length) return true;
  const categoriaPersona = normalizarCategoriaVictima(persona.tipo_victima);
  return valoresFiltro.some(v => normalizarCategoriaVictima(v) === categoriaPersona);
}

function coincideGenero(persona, valoresFiltro) {
  if (!valoresFiltro.length) return true;
  const generoPersona = extraerGenero(persona.tipo_victima);
  return valoresFiltro.some(v => v === generoPersona);
}

if (grid) {
  grid.innerHTML = '';
}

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
  cargarJson('biografias_filtros.json')
])
  .then(([data, filtrosMeta]) => {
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
    document.getElementById('estado-resultados').textContent =
      'No se pudieron cargar las biografías. Probá recargar la página.';
  });

function contarOpcionesDeArray(metadatos, campo) {
  const conteos = new Map();
  metadatos.forEach(item => {
    const vistos = new Set();
    (Array.isArray(item[campo]) ? item[campo] : []).forEach(valor => {
      const clave = normalizarTextoFiltro(valor);
      if (!clave || vistos.has(clave)) return;
      vistos.add(clave);
      conteos.set(clave, (conteos.get(clave) || 0) + 1);
    });
  });
  return conteos;
}

function crearOpcionesDeArray(metadatos, campo) {
  const etiquetas = new Map();
  const conteos = contarOpcionesDeArray(metadatos, campo);
  metadatos.forEach(item => {
    (Array.isArray(item[campo]) ? item[campo] : []).forEach(valor => {
      const clave = normalizarTextoFiltro(valor);
      if (clave && !etiquetas.has(clave)) etiquetas.set(clave, valor.trim());
    });
  });
  return Array.from(etiquetas, ([key, label]) => ({
    value: label,
    label: label,
    count: conteos.get(key) || 0
  }));
}

function inicializarFiltros(explicitData = [], personasConDatos = []) {
  const metadatos = Array.isArray(explicitData) ? explicitData : [];

  // Persona select (single select, no counter)
  poblarSelectPersona(personasConDatos);

  // Nacimiento (lugar de nacimiento con provincia)
  const localidadesPorProvincia = new Map();
  metadatos.forEach(item => {
    const provincia = typeof item.provincia === 'string' ? item.provincia.trim() : '';
    const nacimiento = typeof item.nacimiento === 'string' ? item.nacimiento.trim() : '';
    if (!mapProvincias[provincia] || !nacimiento) return;
    if (!localidadesPorProvincia.has(provincia)) {
      localidadesPorProvincia.set(provincia, new Map());
    }
    const localidades = localidadesPorProvincia.get(provincia);
    const value = JSON.stringify([provincia, nacimiento]);
    if (!localidades.has(value)) {
      localidades.set(value, { value, label: nacimiento, provincia });
    }
  });
  const lugares = [];
  ordenProvincias.forEach(provincia => {
    const localidades = Array.from(localidadesPorProvincia.get(provincia)?.values() || [])
      .sort((a, b) => compararEnEspanol(a.label, b.label));
    localidades.forEach(localidad => {
      const count = metadatos.filter(item =>
        item.provincia.trim() === provincia && item.nacimiento.trim() === localidad.label
      ).length;
      lugares.push({
        ...localidad,
        count,
        group: mapProvincias[provincia]
      });
    });
  });
  poblarMultiselect('filtro-nacimiento', lugares, 'nacimiento');

  // Año de nacimiento
  const conteosAno = new Map();
  metadatos.forEach(item => {
    if (item.ano) conteosAno.set(item.ano, (conteosAno.get(item.ano) || 0) + 1);
  });
  const anos = Array.from(conteosAno, ([ano, count]) => ({
    value: ano,
    label: ano,
    count
  }));
  poblarMultiselect('filtro-ano', anos, 'ano', (a, b) => Number(a.value) - Number(b.value));

  // Campos array
  const campos = [
    ['filtro-primarios', 'primarios'],
    ['filtro-secundarios', 'secundarios'],
    ['filtro-superiores', 'superiores'],
    ['filtro-militancia', 'militancia'],
    ['filtro-deporte', 'deporte'],
    ['filtro-instituciones', 'instituciones'],
    ['filtro-ccdd', 'ccdd']
  ];
  campos.forEach(([multiselectId, campo]) => {
    const opciones = crearOpcionesDeArray(metadatos, campo);
    poblarMultiselect(multiselectId, opciones, campo);
  });

  // Condición de víctima
  const etiquetasVictima = {
    asesinado: 'Asesinado/a',
    desaparecido: 'Desaparecido/a',
    'detenido desaparecido': 'Detenido/a-Desaparecido/a'
  };
  const victimas = new Map();
  metadatos.forEach(item => {
    if (!item.tipo_victima) return;
    const categoria = normalizarCategoriaVictima(item.tipo_victima);
    victimas.set(categoria, etiquetasVictima[categoria] || item.tipo_victima);
  });
  const conteosVictima = new Map();
  metadatos.forEach(item => {
    if (!item.tipo_victima) return;
    const categoria = normalizarCategoriaVictima(item.tipo_victima);
    conteosVictima.set(categoria, (conteosVictima.get(categoria) || 0) + 1);
  });
  const victimasOpciones = Array.from(victimas, ([value, label]) => ({
    value,
    label,
    count: conteosVictima.get(value) || 0
  }));
  poblarMultiselect('filtro-victima', victimasOpciones, 'victima');

  // Género
  const conteosGenero = new Map();
  metadatos.forEach(item => {
    if (!item.tipo_victima) return;
    const genero = extraerGenero(item.tipo_victima);
    if (genero) {
      conteosGenero.set(genero, (conteosGenero.get(genero) || 0) + 1);
    }
  });
  const generosOpciones = Array.from(conteosGenero, ([value, count]) => ({
    value,
    label: value === 'femenino' ? 'Femenino' : 'Masculino',
    count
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
    aplicarFiltros();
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
  listaOpciones.forEach(opcion => {
    const li = document.createElement('li');
    li.className = 'multiselect-option';
    li.dataset.value = opcion.value;
    li.dataset.filterKey = filterKey;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = opcion.value;
    checkbox.id = `${filterKey}-${opcion.value.replace(/[^a-z0-9]/gi, '-')}`;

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
    optionsList.querySelectorAll('.multiselect-option, .multiselect-optgroup').forEach(el => {
      if (el.classList.contains('multiselect-optgroup-label')) return;
      if (el.classList.contains('multiselect-optgroup')) {
        const hasVisible = Array.from(el.querySelectorAll('.multiselect-option'))
          .some(opt => opt.style.display !== 'none');
        el.style.display = hasVisible ? '' : 'none';
        return;
      }
      const label = el.querySelector('label');
      const text = normalizarTextoFiltro(label.textContent);
      const match = !normalizedQuery || text.includes(normalizedQuery);
      el.style.display = match ? '' : 'none';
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
      aplicarFiltros();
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
      const label = option.querySelector('label').textContent;
      const tag = document.createElement('span');
      tag.className = 'multiselect-tag';
      tag.innerHTML = `${escapeHtml(label)} <button type="button" aria-label="Quitar ${escapeHtml(label)}" tabindex="-1"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>`;

      // Use event delegation on tagsContainer for reliable removal
      tag.querySelector('button').addEventListener('click', (e) => {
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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function serializarFiltros() {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([key, value]) => {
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
  const parametros = new URLSearchParams(window.location.search);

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
  const multiselectKeys = ['nacimiento', 'ano', 'primarios', 'secundarios', 'superiores', 'militancia', 'deporte', 'instituciones', 'ccdd', 'victima', 'genero'];
  multiselectKeys.forEach(key => {
    const valores = parametros.getAll(key);
    if (valores.length > 0) {
      const multiselect = document.getElementById(`filtro-${key}`);
      if (multiselect) {
        const optionsList = multiselect.querySelector('.multiselect-options');
        valores.forEach(valor => {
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

function actualizarUrlFiltros() {
  const query = serializarFiltros();
  const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', url);
}

function render(lista) {
  grid.innerHTML = '';
  grid.hidden = lista.length === 0;
  const tpl = document.getElementById('card-template');
  const listaOrdenada = [...lista].sort((a, b) =>
    compararEnEspanol(a.nombre, b.nombre)
  );
  listaOrdenada.forEach((p, index) => {
    const card = tpl.content.cloneNode(true);
    const img = card.querySelector('img');
    const h3 = card.querySelector('h3');
    const link = card.querySelector('.card-click');
    const fotoOriginal = p.foto.replace(/\\/g, '/');
    const esWebP = /\.webp$/i.test(fotoOriginal);
    const fotoMiniatura = esWebP
      ? fotoOriginal
      : `fotos/optimizadas/${p.id}-600.jpg`;
    const fotoGrande = `fotos/optimizadas/${p.id}-1200.jpg`;

    img.src = fotoMiniatura;
    img.loading = index < 4 ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.width = 600;
    img.height = 600;
    img.alt = '';
    if (index === 0) img.fetchPriority = 'high';
    h3.textContent = p.nombre.trim();
    const parametrosFiltros = serializarFiltros();
    const queryFiltros = parametrosFiltros
      ? `&filtros=${encodeURIComponent(parametrosFiltros)}`
      : '';
    link.href = `detalle.html?id=${encodeURIComponent(p.id)}${queryFiltros}`;
    grid.appendChild(card);
  });
  document.getElementById('estado-resultados').textContent = lista.length
    ? `${lista.length} de ${personas.length} biografías.`
    : `0 de ${personas.length} biografías. No se encontraron biografías con esos filtros.`;
}

function aplicarFiltros() {
  let resultado = personas.slice();

  if (filtros.persona) {
    resultado = resultado.filter(persona => persona.id === filtros.persona);
  }

  if (filtros.nacimiento.length > 0) {
    resultado = resultado.filter(persona => {
      return filtros.nacimiento.some(lugar => {
        try {
          const [provincia, nacimiento] = JSON.parse(lugar);
          return persona.provincia.trim() === provincia && persona.nacimiento.trim() === nacimiento;
        } catch (error) {
          return false;
        }
      });
    });
  }

  if (filtros.ano.length > 0) {
    resultado = resultado.filter(persona => filtros.ano.includes(persona.ano));
  }

  if (filtros.primarios.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'primarios', filtros.primarios));
  }

  if (filtros.secundarios.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'secundarios', filtros.secundarios));
  }

  if (filtros.superiores.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'superiores', filtros.superiores));
  }

  if (filtros.militancia.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'militancia', filtros.militancia));
  }

  if (filtros.deporte.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'deporte', filtros.deporte));
  }

  if (filtros.instituciones.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'instituciones', filtros.instituciones));
  }

  if (filtros.ccdd.length > 0) {
    resultado = resultado.filter(p => coincideArray(p, 'ccdd', filtros.ccdd));
  }

  if (filtros.victima.length > 0) {
    resultado = resultado.filter(p => coincideVictima(p, filtros.victima));
  }

  if (filtros.genero.length > 0) {
    resultado = resultado.filter(p => coincideGenero(p, filtros.genero));
  }

  render(resultado);
  actualizarUrlFiltros();
}

botonReset.addEventListener('click', () => {
  filtros = {
    persona: '',
    nacimiento: [],
    ano: [],
    primarios: [],
    secundarios: [],
    superiores: [],
    militancia: [],
    deporte: [],
    instituciones: [],
    ccdd: [],
    victima: [],
    genero: []
  };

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
});