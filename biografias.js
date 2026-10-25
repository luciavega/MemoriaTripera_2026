let personas = [];
let filtros = {
  persona: '',
  nacimiento: '',
  ano: '',
  primarios: '',
  secundarios: '',
  superiores: '',
  militancia: '',
  deporte: '',
  instituciones: '',
  ccdd: '',
  victima: ''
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
    .replace(/[\u0300-\u036f]/g, '')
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

function compararEnEspanol(a, b) {
  return collatorEspanol.compare(a.trim(), b.trim());
}

function coincideArray(persona, campo, valorFiltro) {
  const valores = Array.isArray(persona[campo]) ? persona[campo] : [];
  const buscado = normalizarTextoFiltro(valorFiltro);
  return valores.some(valor => normalizarTextoFiltro(valor) === buscado);
}

function coincideVictima(persona, valorFiltro) {
  return normalizarCategoriaVictima(persona.tipo_victima) === normalizarCategoriaVictima(valorFiltro);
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
    label: `${label} (${conteos.get(key) || 0})`
  }));
}

function inicializarFiltros(explicitData = [], personasConDatos = []) {
  const metadatos = Array.isArray(explicitData) ? explicitData : [];
  poblarSelect('filtro-persona', personasConDatos.map(persona => ({
    value: persona.id,
    label: `${persona.nombre.trim()} (1)`
  })), 'persona');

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
        label: `${localidad.label} (${count})`,
        group: mapProvincias[provincia]
      });
    });
  });
  poblarSelect('filtro-nacimiento', lugares, 'nacimiento');

  const conteosAno = new Map();
  metadatos.forEach(item => {
    if (item.ano) conteosAno.set(item.ano, (conteosAno.get(item.ano) || 0) + 1);
  });
  poblarSelect('filtro-ano', Array.from(conteosAno, ([ano, count]) => ({
    value: ano,
    label: `${ano} (${count})`
  })), 'ano', (a, b) => Number(a.value) - Number(b.value));

  const campos = [
    ['filtro-primarios', 'primarios'],
    ['filtro-secundarios', 'secundarios'],
    ['filtro-superiores', 'superiores'],
    ['filtro-militancia', 'militancia'],
    ['filtro-deporte', 'deporte'],
    ['filtro-instituciones', 'instituciones'],
    ['filtro-ccdd', 'ccdd']
  ];
  campos.forEach(([selectId, campo]) => {
    const opciones = crearOpcionesDeArray(metadatos, campo);
    poblarSelect(selectId, opciones, campo);
  });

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
  poblarSelect('filtro-victima', Array.from(victimas, ([value, label]) => ({
    value,
    label: `${label} (${conteosVictima.get(value) || 0})`
  })), 'victima');
}

function poblarSelect(selectId, opciones, filterKey, comparador = null) {
  const select = document.getElementById(selectId);
  if (!select) return;
  const listaOpciones = opciones
    .filter(opcion => opcion.value && opcion.label.trim());
  if (comparador || !listaOpciones.some(opcion => opcion.group)) {
    listaOpciones.sort(comparador || ((a, b) =>
      compararEnEspanol(
        a.label.replace(/\s+\(\d+\)$/, ''),
        b.label.replace(/\s+\(\d+\)$/, '')
      )
    ));
  }
  const placeholder = select.options[0];
  select.replaceChildren(placeholder);
  const grupos = new Map();
  listaOpciones.forEach(opcion => {
    const option = document.createElement('option');
    option.value = opcion.value;
    option.textContent = opcion.label;
    if (opcion.group) {
      if (!grupos.has(opcion.group)) {
        const grupo = document.createElement('optgroup');
        grupo.label = opcion.group;
        grupos.set(opcion.group, grupo);
        select.appendChild(grupo);
      }
      grupos.get(opcion.group).appendChild(option);
    } else {
      select.appendChild(option);
    }
  });

  select.dataset.filterKey = filterKey;
  select.disabled = listaOpciones.length === 0;
  if (select.disabled) placeholder.textContent = 'Sin datos estructurados';

  select.addEventListener('change', () => {
    filtros[filterKey] = select.value;
    aplicarFiltros();
  });
}

function serializarFiltros() {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([key, value]) => {
    if (value) parametros.set(key, value);
  });
  return parametros.toString();
}

function restaurarFiltrosDesdeUrl() {
  const parametros = new URLSearchParams(window.location.search);
  Object.keys(filtros).forEach(key => {
    const valor = parametros.get(key);
    if (valor === null) return;
    const select = document.querySelector(`[data-filter-key="${key}"]`);
    if (select && Array.from(select.options).some(option => option.value === valor)) {
      filtros[key] = valor;
      select.value = valor;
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

  if (filtros.nacimiento) {
    let lugarSeleccionado;
    try {
      lugarSeleccionado = JSON.parse(filtros.nacimiento);
    } catch (error) {
      console.error('No se pudo interpretar el lugar de nacimiento seleccionado:', error);
      lugarSeleccionado = null;
    }
    resultado = resultado.filter(persona =>
      lugarSeleccionado &&
      persona.provincia.trim() === lugarSeleccionado[0] &&
      persona.nacimiento.trim() === lugarSeleccionado[1]
    );
  }

  if (filtros.ano) {
    resultado = resultado.filter(persona => persona.ano === filtros.ano);
  }

  if (filtros.primarios) {
    resultado = resultado.filter(p => coincideArray(p, 'primarios', filtros.primarios));
  }

  if (filtros.secundarios) {
    resultado = resultado.filter(p => coincideArray(p, 'secundarios', filtros.secundarios));
  }

  if (filtros.superiores) {
    resultado = resultado.filter(p => coincideArray(p, 'superiores', filtros.superiores));
  }

  if (filtros.militancia) {
    resultado = resultado.filter(p => coincideArray(p, 'militancia', filtros.militancia));
  }

  if (filtros.deporte) {
    resultado = resultado.filter(p => coincideArray(p, 'deporte', filtros.deporte));
  }

  if (filtros.instituciones) {
    resultado = resultado.filter(p => coincideArray(p, 'instituciones', filtros.instituciones));
  }

  if (filtros.ccdd) {
    resultado = resultado.filter(p => coincideArray(p, 'ccdd', filtros.ccdd));
  }

  if (filtros.victima) {
    resultado = resultado.filter(p => coincideVictima(p, filtros.victima));
  }

  render(resultado);
  actualizarUrlFiltros();
}

botonReset.addEventListener('click', () => {
  filtros = {
    persona: '',
    nacimiento: '',
    ano: '',
    primarios: '',
    secundarios: '',
    superiores: '',
    militancia: '',
    deporte: '',
    instituciones: '',
    ccdd: '',
    victima: ''
  };
  document.querySelectorAll('.sidebar select').forEach(select => {
    select.value = '';
  });
  aplicarFiltros();
});