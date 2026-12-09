const glosario = {
  "AAA": "Alianza Anticomunista Argentina",
  "ACNUR": "Alto Comisionado de las Naciones Unidas para los Refugiados",
  "APDH": "Asamblea Permanente por los Derechos Humanos",
  "ARS": "Astillero Río Santiago",
  "ATE": "Asociación de Trabajadores del Estado",
  "ATULP": "Asociación de Trabajadores de la Universidad Nacional de La Plata",
  "CCD": "Centro Clandestino de Detención",
  "CCDTyE": "Centro Clandestino de Detención Tortura y Exterminio",
  "CCDyT": "Centro Clandestino de Detención y Tortura",
  "CNU": "Concentración Nacional Universitaria",
  "CPM": "Comisión Provincial por la Memoria",
  "DGCyE": "Dirección General de Cultura y Educación",
  "EAAF": "Equipo Argentino de Antropología Forense",
  "ERP": "Ejército Revolucionario del Pueblo",
  "FAEP": "Frente de agrupaciones Eva Perón",
  "FaHCE": "Facultad de Humanidades y Ciencias de la Educación de la UNLP",
  "FAL22": "Fuerzas Argentinas de Liberación “22 de agosto”",
  "FAR": "Fuerzas Armadas Revolucionarias",
  "FAS": "Frente Antiimperialista por el Socialismo",
  "FAU": "Facultad de Arquitectura y Urbanismo de la UNLP",
  "FAUDI": "Frente de Agrupaciones Universitarias de Izquierda",
  "FCE": "Facultad de Ciencias Económicas de la UNLP",
  "FCEx": "Facultad de Ciencias Exactas de la UNLP",
  "FCJyS": "Facultad de Ciencias Jurídicas y Sociales de la UNLP",
  "FCM": "Facultad de Ciencias Médicas de la UNLP",
  "FCNyM": "Facultad de Ciencias Naturales y Museo de la UNLP",
  "FDA": "Facultad de Artes de la UNLP",
  "FEP": "Federación de Estudiantes Peronistas",
  "FI": "Facultad de Ingeniería de la UNLP",
  "FJC": "Federación Juvenil Comunista",
  "FOLP": "Facultad de Odontología de la UNLP",
  "FORA": "Federación Obrera Regional Argentina",
  "FRP": "Frente Revolucionario Peronista",
  "FULP": "Federación Universitaria de La Plata",
  "FURN": "Federación Universitaria de la Revolución Nacional",
  "GUS": "Grupo Universitario Socialista",
  "GRA": "Grupo Revolucionario Anarquista",
  "GRB": "Grupos Revolucionarios de Base",
  "GRESS": "Grupo de Estudiantes Secundarios Socialistas",
  "IMP": "Intransigencia y Movilización Peronista",
  "JP": "Juventud Peronista",
  "JTP": "Juventud Trabajadora Peronista",
  "JUP": "Juventud Universitaria Peronista",
  "MR17": "Movimiento Revolucionario “17 de octubre”",
  "OCPO": "Organización Comunista Poder Obrero",
  "PBA": "Provincia de Buenos Aires",
  "PCML": "Partido Comunista Marxista Leninista",
  "PCR": "Partido Comunista Revolucionario",
  "PRT": "Partido Revolucionario de los Trabajadores",
  "PST": "Partido Socialista de los Trabajadores",
  "RL": "Resistencia Libertaria",
  "SIAP": "Sociedad Industrial de Aparatos de Precisión",
  "SUPE": "Sindicato Unido Petroleros del Estado",
  "UAR": "Unión Argentina de Rugby",
  "UBA": "Universidad de Buenos Aires",
  "UES": "Unión de Estudiantes Secundarios",
  "UNESCO": "Organización de las Naciones Unidas para la Educación, la Ciencia y la Cultura",
  "UNLP": "Universidad Nacional de La Plata",
  "YPF": "Yacimientos Petrolíferos Fiscales"
};

const glosarioSubtitulos = {
  ...glosario,
  "CTERA": "Confederación de Trabajadores de la Educación de la República Argentina",
  "FAL": "Fuerzas Armadas de Liberación",
  "FAL 22": glosario.FAL22,
  "FR17": "Frente Revolucionario 17 de Octubre",
  "PROA": "Partido Revolucionario de los Obreros Argentinos",
  "UPCN": "Unión del Personal Civil de la Nación"
};

function regexSiglas(entradas) {
    const claves = Object.keys(entradas)
        .sort((a, b) => b.length - a.length)
        .map(clave => clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp(`\\b(${claves.join('|')})\\b`, 'g');
}

function aplicarGlosario() {
    const body = document.body;
    let identificadorTooltip = 0;
    const regexGlosario = regexSiglas(glosario);
    const regexSubtitulos = regexSiglas(glosarioSubtitulos);

    function crearExplicacion(sigla, nombre) {
        const tooltipId = `sigla-explicacion-${identificadorTooltip++}`;
        return `<button class="sigla-tooltip" type="button" aria-controls="${tooltipId}" aria-describedby="${tooltipId}" aria-expanded="false"><abbr>${sigla}</abbr><span class="tooltiptext" id="${tooltipId}" role="tooltip" hidden>${nombre}</span></button>`;
    }

    function recorrerNodo(nodo) {
        if (nodo.nodeType === 3) {
            if (nodo.parentElement && nodo.parentElement.closest('a, button, abbr, .tooltiptext, script, style')) {
                return;
            }

            const enSubtitulo = nodo.parentElement?.closest('#bio-subtitulo');
            const entradas = enSubtitulo ? glosarioSubtitulos : glosario;
            const regex = enSubtitulo ? regexSubtitulos : regexGlosario;
            const coincidencias = [...nodo.nodeValue.matchAll(regex)];
            if (coincidencias.length) {
                const fragmento = document.createDocumentFragment();
                let inicio = 0;
                coincidencias.forEach(coincidencia => {
                    fragmento.append(nodo.ownerDocument.createTextNode(nodo.nodeValue.slice(inicio, coincidencia.index)));
                    const plantilla = document.createElement('template');
                    const sigla = coincidencia[0];
                    plantilla.innerHTML = crearExplicacion(sigla, entradas[sigla]);
                    fragmento.append(plantilla.content);
                    inicio = coincidencia.index + coincidencia[0].length;
                });
                fragmento.append(nodo.ownerDocument.createTextNode(nodo.nodeValue.slice(inicio)));
                nodo.replaceWith(fragmento);
            }
        } else {
            nodo.childNodes.forEach(nodoHijo => recorrerNodo(nodoHijo));
        }
    }

    recorrerNodo(body);

    body.addEventListener('click', event => {
        const sigla = event.target.closest('.sigla-tooltip');
        if (!sigla) {
            body.querySelectorAll('.sigla-tooltip[aria-expanded="true"]').forEach(cerrarExplicacion);
            return;
        }

        const estabaAbierta = sigla.getAttribute('aria-expanded') === 'true';
        body.querySelectorAll('.sigla-tooltip[aria-expanded="true"]').forEach(cerrarExplicacion);
        if (!estabaAbierta) abrirExplicacion(sigla);
    });

    body.addEventListener('keydown', event => {
        const sigla = event.target.closest('.sigla-tooltip');
        if (!sigla) return;

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (sigla.getAttribute('aria-expanded') === 'true') {
                cerrarExplicacion(sigla);
            } else {
                abrirExplicacion(sigla);
            }
        } else if (event.key === 'Escape' && sigla.getAttribute('aria-expanded') === 'true') {
            cerrarExplicacion(sigla);
        }
    });

    function actualizarExplicaciones() {
        if (!window.matchMedia('(max-width: 600px)').matches) return;
        body.querySelectorAll('#detalle-container .sigla-tooltip[aria-expanded="true"]').forEach(posicionarExplicacion);
    }

    window.addEventListener('scroll', actualizarExplicaciones, { passive: true });
    window.addEventListener('resize', actualizarExplicaciones);
}

function abrirExplicacion(sigla) {
    sigla.setAttribute('aria-expanded', 'true');
    sigla.querySelector('.tooltiptext').hidden = false;
    if (sigla.closest('#detalle-container') && window.matchMedia('(max-width: 600px)').matches) {
        posicionarExplicacion(sigla);
    }
}

function posicionarExplicacion(sigla) {
    const tooltip = sigla.querySelector('.tooltiptext');
    const palabra = sigla.querySelector('abbr').getBoundingClientRect();
    const panel = tooltip.getBoundingClientRect();
    const margen = 16;
    const separacion = 8;
    const ancho = document.documentElement.clientWidth;
    const espacioAbajo = window.innerHeight - palabra.bottom - margen;
    const arriba = espacioAbajo < panel.height + separacion && palabra.top - margen > espacioAbajo;
    const x = Math.max(margen, Math.min(
        palabra.left + (palabra.width - panel.width) / 2,
        ancho - panel.width - margen
    ));
    const y = arriba ? palabra.top - panel.height - separacion : palabra.bottom + separacion;

    // El panel puede estar dentro de un contenedor transformado.
    const baseX = panel.left - (parseFloat(tooltip.style.getPropertyValue('--tooltip-x')) || 0);
    const baseY = panel.top - (parseFloat(tooltip.style.getPropertyValue('--tooltip-y')) || 0);
    tooltip.style.setProperty('--tooltip-x', `${x - baseX}px`);
    tooltip.style.setProperty('--tooltip-y', `${y - baseY}px`);
}

function cerrarExplicacion(sigla) {
    sigla.setAttribute('aria-expanded', 'false');
    sigla.querySelector('.tooltiptext').hidden = true;
}
