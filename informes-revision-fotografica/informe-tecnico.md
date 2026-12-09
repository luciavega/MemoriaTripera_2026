# Informe técnico de revisión fotográfica

## Resultado

Revisé las 75 biografías a partir del estado local del proyecto y de la hoja **FOTOS** de `FILTROS Y FOTOS.xlsx`. El recuento suma el retrato principal y las imágenes de la galería. La portada del listado es una variante del retrato y cuenta una sola vez.

- **63 de las 74 fichas con objetivo numérico** coinciden exactamente con la planilla. Raverta ya estaba en 19 de 19 al comenzar.
- **11 fichas** tienen una diferencia numérica. Una es Larcamón, que queda resuelta según su instrucción específica.
- **Una ficha**, De Livano, figura como «Varias» y queda resuelta según la selección editorial vigente. Su galería conserva las diez imágenes contando el retrato y la ficha de socia.
- **65 de 75 fichas** cumplen con el criterio aplicable. En las **10 restantes** se necesitan **11 materiales o confirmaciones**.

La cifra de 62 correspondía a una etapa anterior. En esa etapa había 12 diferencias numéricas y un caso sin total numérico, De Livano. La actualización anterior llevó a Raverta a su objetivo de 19 y a Mendiburu a 3 de 4. En esta revisión Di Giacinti pasó de 6 a 8. El número de coincidencias exactas sigue siendo 63.

## Incorporaciones

Agregué **dos fotografías** de Julio César Di Giacinti Torrillas que estaban sin publicar en el respaldo. Las copias de ese respaldo son **idénticas byte por byte** a las imágenes que la FAU-UNLP identifica en su archivo. Los pies indican que Julio está en ambas escenas. Las descripciones del sitio identifican las escenas completas, sin asignarle una posición que la fuente no indica. [Registro de la FAU-UNLP](https://www.fau.unlp.edu.ar/24M/28-di-giacinti-torrillas-julio-cesar.php)

| Original recuperado | Identificación |
|---|---|
| `Julio en 1er grado esc 11.jpg` | Julio con sus compañeros de primer grado en la Escuela N.º 11 Florentino Ameghino. |
| `Julio en el Nacional.jpg` | Julio con sus compañeros del Colegio Nacional. |

No apareció una ficha de socio o patrimonial nueva en los archivos revisados. Se conservaron las fichas ya publicadas, incluida la ficha de socia 1 de Larcamón y la solicitud de ingreso de Horacio Omar Rivelli.

## Pendientes y diferencias de la planilla

| Persona | Web / Excel | Resultado de la revisión |
|---|---:|---|
| Bacchini | 21 / 22 | Falta una toma distinta. Las páginas de texto, el diploma y las copias de escaneos no aportan una fotografía publicable. La observación de la planilla suma 25. |
| Benítez Reguera | 11 / 12 | Falta una toma distinta. Los candidatos restantes son versiones repetidas de la misma escena o reversos sin foto. |
| Cena | 4 / 5 | Falta una toma distinta. La candidata adicional del respaldo es un recorte de una toma publicada. |
| Di Giacinti | 8 / 9 | Falta la ficha de socio. La fila dice «No» en «Archivo fotos», aunque hay material en el respaldo. |
| Fueyo | 4 / 6 | Faltan dos fotos identificadas. Los PDF contienen escenas grupales de colonia y de escuela que pueden servir si se ubica a Roberto en ellas. Se mantienen los dos retratos escolares ya extraídos. |
| Mendiburu | 3 / 4 | Falta una imagen identificada o la ubicación de Daniel en `mendiburu rugby 2.jpg`. El segundo nombre dice «Alberto» en la planilla y «Eduardo» en la ficha y el legajo. La correspondencia entre los registros está respaldada y el nombre publicado se conservó. [Legajo de la FAU-UNLP](https://www.fau.unlp.edu.ar/24M/62-mendiburu-eli%C3%A7abe-daniel-eduardo.php) |
| Mucciolo | 3 / 4 | Falta otra toma de adulta. El PDF repite un retrato publicado y la captura del respaldo parece una variante de esa imagen. |
| Pascua | 2 / 3 | Falta la ficha de socio. El encuadre de la portada mantiene el retrato completo. |
| Horacio Omar Rivelli | 2 / 3 | Falta una imagen distinta identificada. La solicitud de ingreso ya está publicada. |
| Rocamora | 2 / 3 | Falta la ficha de socio o una tercera fotografía identificada. |
| Larcamón | 2 / 3 | Se aplica la indicación específica «Solo subir la ficha de socia 1». Se mantienen un retrato y esa ficha. |
| De Livano | 10 / Varias | Se mantuvo la selección. Las copias de las tomas de Bariloche y las escenas sin identificación suficiente quedaron fuera. |

La revisión incluyó las carpetas y subcarpetas individuales, el respaldo de biografías de octubre, la copia anterior del proyecto, el historial local, las entradas de los ZIP y los documentos de los casos pendientes. Se buscaron imágenes incrustadas en los Word y se compararon visualmente los recortes, las tomas grupales y los candidatos de nombre genérico. El [listado para Gimnasia](material-faltante-gimnasia.md) distingue material no localizado de material disponible que requiere identificación.

## Archivos y pruebas

- Cambié `biografias_fotos.json` para incorporar las dos entradas. Copié los originales sin alterar a `Biografias/Di Giacinti Torrillas, Julio César/archivo-revisado/`.
- Generé `archivo-escolar-primer-grado-600.jpg` y `archivo-escolar-colegio-nacional-600.jpg` en `fotos/optimizadas/archivo/di-giacinti-torrillas-julio-cesar/`. Cada imagen usa el mismo archivo para miniatura y ampliación, dado el tamaño del original.
- Comprobé por hash que `biografias.json`, `biografias.js`, `styles.css`, `detalle.html`, `index.html`, `biografias_filtros.json` y el Excel conservan el contenido anterior a esta revisión.
- Validé los JSON, la existencia de los originales y las rutas de publicación, y la ausencia de duplicados exactos entre las fotos contabilizadas.
- En Chrome a **1440 px y 390 px** comprobé las **75 portadas**, los **75 retratos de ficha** y las **269 imágenes adicionales**. El recorrido de galerías y la carga terminaron sin errores. El filtro de género pasó de 75 a 14 resultados y volvió a 75 al restablecerlo, en ambos tamaños.

Los cambios se dejaron locales, sin commit ni push.
