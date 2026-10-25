function prepararReproductoresYoutube(raiz = document) {
  raiz.querySelectorAll('.youtube-facade[data-youtube-url]:not([data-ready])').forEach(facade => {
    const videoUrl = new URL(facade.dataset.youtubeUrl);
    const videoId = videoUrl.pathname.split('/').filter(Boolean).pop();
    const titulo = facade.dataset.youtubeTitle || 'Video de YouTube';
    const boton = document.createElement('button');
    const imagen = document.createElement('img');
    const icono = document.createElement('span');

    facade.dataset.ready = 'true';
    boton.className = 'youtube-facade-button';
    boton.type = 'button';
    boton.setAttribute('aria-label', `Reproducir: ${titulo}`);
    imagen.src = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
    imagen.alt = '';
    imagen.width = 480;
    imagen.height = 360;
    imagen.loading = facade.hasAttribute('data-youtube-priority') ? 'eager' : 'lazy';
    imagen.decoding = 'async';
    imagen.setAttribute('aria-hidden', 'true');
    icono.className = 'youtube-facade-play';
    icono.setAttribute('aria-hidden', 'true');
    boton.append(imagen, icono);
    boton.addEventListener('click', () => {
      videoUrl.hostname = 'www.youtube-nocookie.com';
      videoUrl.searchParams.set('autoplay', '1');

      const iframe = document.createElement('iframe');
      iframe.className = 'youtube-facade-embed';
      iframe.src = videoUrl.href;
      iframe.title = titulo;
      iframe.loading = 'eager';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      facade.replaceChildren(iframe);
    }, { once: true });
    facade.replaceChildren(boton);
  });
}

prepararReproductoresYoutube();
new MutationObserver(registros => {
  registros.forEach(registro => {
    registro.addedNodes.forEach(nodo => {
      if (nodo.nodeType === Node.ELEMENT_NODE) {
        prepararReproductoresYoutube(nodo);
      }
    });
  });
}).observe(document.documentElement, { childList: true, subtree: true });
