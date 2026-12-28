# Blindspot · v1.21.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot añade recordatorios automáticos en DeepSeek Harness con cualquier modelo o proveedor. Abarca consultas incompletas, transacciones de bases de datos y respuestas tardías.

`text` recuerda comprobar los límites del resaltado en búsquedas y los sufijos de nombres con longitud limitada. Prueba los emojis compuestos y las ligaduras como `क्ष` (Unicode GB9c) con y sin `Intl.Segmenter`. Usa un polyfill de grafemas si hace falta. La comprobación de puntos de código no cubre estos límites.

Desde 1.12, los límites de dos recordatorios y 256 caracteres solo afectan al mensaje del modelo. Si el aviso de `text` no cabe, la comprobación sigue activa. Desactivar la regla también desactiva la comprobación.

Para `text` se analizan automáticamente las respuestas JavaScript y escrituras completas JS autorizadas sin ejecutar código. Consulta `/blindspot status` o `polyfill` en `/blindspot results`. `missing-fallback` indica una posible omisión, `unverified` una duda y `null` la ausencia de diagnóstico. Límite de 65 536 unidades UTF-16 por entrada. Prueba sin la API.

Para un alias directo como `const C = Intl.Segmenter; new C()` en el mismo ámbito, el aviso señala la llamada al constructor. Si hay una condición de protección, una alternativa o una referencia ambigua, el resultado queda sin verificar.

Desde 1.13, `polyfillReport.state` distingue `not-run` de `no-target`. `details` guarda hasta 32 motivos con origen, bloque, línea y columna desde 1, sin texto original. `omitted` cuenta el resto. Errores de análisis, TS/JSX no compatible, exceso de tamaño y posibles polyfills externos quedan sin verificar.

El diagnóstico ampliado comprueba el JS final tras una edición autorizada correcta con hashes coincidentes. Para tres archivos autorizados, `persist` simula rechazos, excepciones y reintentos sin ejecutar código del proyecto ni elegir parches. Desactiva `extendedChecks` para conservar solo las comprobaciones originales.

Activa **Respuestas tardías** en las comprobaciones ampliadas con la regla `stale` (opción desactivada por defecto). En respuestas pertinentes y cambios JS aprobados se analiza una sola función síncrona con ocho combinaciones de `open`, `worker` y `round`. Si acepta una respuesta tardía, el panel y `/blindspot results` muestran un ejemplo sintético. Las rutas desconocidas quedan sin verificar.

Las mediciones de la cuenta oficial y Command Code se separan. Si faltan versión del host, compilación, nivel de razonamiento o uso, se mantiene la política fija. La selección sin conexión no mide calidad ni ahorro de tokens.

Abre el panel de sesión para ver los motivos y los siguientes pasos sin comandos. Si el host no identifica la sesión activa, usa `/blindspot results`.

Si no hay resultados ni comparaciones de coste, el panel queda vacío. Si la consulta falla o tarda más de cinco segundos, pulsa **Reintentar** para recargar el diagnóstico de la sesión sin volver a llamar al modelo.

`persist` comprueba que un fallo al guardar en local no deje mensajes de éxito ni saldos incorrectos.

`batch` sugiere agrupar lecturas repetidas de SQL o IndexedDB y comparar resultados. No ejecuta consultas.

`parity` propone compartir validaciones entre vista previa y ejecución o presupuesto y pago. Revisa los datos antes de escribir.

La vista previa y `--explain` muestran los mismos identificadores, códigos de exclusión y longitud de las instrucciones (puntos de código Unicode y bytes UTF-8).

## Instalación

**npm · 1.11.2**  ·  **1.21.0 (.tgz)**  ·  **Recordatorios automáticos y ajustes**

Consulta la versión publicada con `npm view dsh-blindspot@latest version`. El comando de instalación fija la versión 1.11.2 sin los nuevos diagnósticos. Hasta que npm publique la 1.21.0, usa el archivo local.

Desde la versión 1.11.2, Blindspot comprueba las API de DSH al iniciar. Las versiones posteriores de DSH pueden cargarlo si mantienen la compatibilidad.

Sustituye `desktop` por el nombre de tu perfil e instala [Blindspot desde npm](https://www.npmjs.com/package/dsh-blindspot).

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

Para instalar sin conexión, guarda el archivo en una carpeta permanente y abre PowerShell allí. Para generarlo desde el código fuente, ejecuta `npm run release` en el repositorio y abre `dist`.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.21.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

Reinicia DSH. Los recordatorios se activan automáticamente en todos los modelos. En **Ajustes → Blindspot** puedes cambiar la activación automática, el idioma y cada regla. Los cambios se aplican en la siguiente solicitud.

## Ejemplo

```text
/blindspot lang es
/blindspot preview Guarda los pedidos y los pagos en dos tablas de PostgreSQL
```

Usa `/blindspot off` para pausar la sesión y `/blindspot auto` para recuperar los ajustes del perfil. Verificar archivos y sugerir parches requiere autorización adicional. Cambiar de proveedor o modelo revoca el acceso. Solo optimización automática del coste · DeepSeek Flash 1214.

`/blindspot on` ya no concede acceso. Elige un modo y revisa la ruta. Solo si confías en el archivo y el límite cuenta puntos de código Unicode, ejecuta `/blindspot approve <código>` en 60 segundos.

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify` comprueba `write` y `edit` con una sola coincidencia de DSH. `repair` también verifica una propuesta en memoria. Ningún modo escribe archivos ni ejecuta código del proyecto. Usa `/blindspot results` para los últimos 32 registros, `/blindspot patch` para la propuesta y `/blindspot off` para borrar el permiso y el historial.

La verificación empieza con un intento activo. Usa `/blindspot parallel 2` o `4` en cada sesión autorizada para verificar conjuntos independientes en paralelo. Rige el límite activo más bajo. Los conflictos suspenden la evaluación sin retrasar las escrituras de DSH. `/blindspot parallel 1` restaura la verificación en serie.

Autoriza `/blindspot on repair label.js --compare` para probar hasta dos opciones sobre el mismo original. `/blindspot patch` muestra la opción válida con la menor suma de bytes insertados y eliminados. En caso de empate, consulta `/blindspot patch 1` y `/blindspot patch 2`. Sin esta opción se prueba un solo candidato.

Blindspot repite dos veces las mismas pruebas antes y después del cambio. Solo pasar de éxito a fallo cuenta como regresión. No propone parches para fallos previos, ambiguos o inestables. Si confirma que el archivo es nuevo (`created`), puede proponer un cambio.

Volver a una sola comprobación → `/blindspot attribution off` · ↩ `/blindspot attribution on`

En una misma sesión autorizada, solo se reutilizan resultados correctos para archivos idénticos. Se contrasta la primera coincidencia y cada 32 a partir de ella con una comprobación completa. Usa `/blindspot reuse off` para comprobar todo y `/blindspot reuse on` para reactivar la reutilización.

Por defecto, `/blindspot trim observe` calcula el ahorro posible en bytes sin cambiar los avisos. Con `/blindspot trim on`, tras verificar una tarea que menciona `truncateLabel`, se omite solo el recordatorio de corte Unicode durante 60 s como máximo. Se mantienen los avisos de resaltado y sufijos. `/blindspot trim off` restaura el texto. Se miden bytes UTF-8, no tokens facturados.

Una ruta relativa `.js` o `.mjs` de hasta 16 KiB, por defecto `label.js`. Solo se reconoce un módulo con la función indicada o su forma corregida y un límite entero no negativo. Otras implementaciones y cambios externos o de consola no tienen garantía de verificación.

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## Reglas de la sesión

Añade `hint` antes de `exclude`, `include` y `reset`. Desactivar una regla desactiva sus avisos y diagnósticos. La verificación y la vista previa autorizadas siguen disponibles.

Usa `/blindspot hint exclude atomic` para omitir una regla duplicada y `/blindspot hint include atomic` para restaurarla. Consulta los ID con `/blindspot status`. Usa `/blindspot hint reset` o desactiva el complemento para borrar las exclusiones.

## Idioma

Elige el idioma de la sesión con `/blindspot lang es`. El modo `auto` consulta primero DSH y después las variables de entorno. Si no hay un idioma compatible, usa inglés. La CLI de reglas admite `--lang`.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang es --task "Guarda los pedidos y los pagos en dos tablas de PostgreSQL"
```

## Actualizar, volver atrás o desinstalar

Conserva el paquete anterior. Instala el nuevo en el mismo perfil, reinicia y comprueba la versión. Para volver atrás, ejecuta los dos primeros comandos y reinicia. El último comando desinstala el complemento.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.20.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## Límites

Cada solicitud recibe hasta dos indicaciones con un máximo de 256 caracteres en total. Las palabras clave pueden dar lugar a errores de interpretación. No hay llamadas adicionales al modelo y el complemento no guarda el texto original. Las indicaciones cuentan como entrada. Evita duplicarlas en `AGENTS.md`. Aún no se ha medido el efecto sobre el código generado.

## `--bundle`

Autoriza tres archivos del mismo directorio en orden de interfaz, almacenamiento y estado. Solo se admiten las plantillas síncronas exactas del ejemplo, que requiere corrección. Se comprueban reversión, reintento y efectos duplicados juntos. El parche conjunto nunca se aplica automáticamente.

~~~text
/blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare
~~~

`ui.mjs`

~~~js
import {save} from './store.mjs';
import {apply} from './state.mjs';
export function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)}
~~~

`store.mjs`

~~~js
export function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true}
~~~

`state.mjs`

~~~js
export function apply(state,id){state.push(id)}
~~~

## `--journal`

El registro es opcional. Tras reiniciar, autoriza el mismo alcance y opciones. Al reanudar se comprueban los archivos sin repetir escrituras. Los cambios parciales o externos quedan pendientes. Desactivar conserva las entradas. Resolve elimina solo el registro elegido. No se recupera el contenido borrado.

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

Una regresión grave reproducible tras aplicar un cambio suspende solo esa versión en el proyecto. Se mantienen las comprobaciones y los avisos. Usa `/blindspot guard` y luego `/blindspot guard recheck <transform>` para solicitar una nueva autorización tras verificar. Con `--journal` la suspensión persiste tras reiniciar. Si falla el monitor, solo se verifica.

## `/blindspot cost`

El panel y `status` muestran tokens por éxito verificado de fixed / trial, pares válidos, solicitudes posteriores de la tarea actual o anterior y el motivo de la decisión. Los bytes omitidos y las pruebas A/B/C no influyen en la selección automática.

Tras autorizar, usa `/blindspot cost start` antes de la tarea y `/blindspot cost finish` al terminar, incluidos los reintentos. Consulta `/blindspot cost`. Compara `cost fixed` y `cost trial` con entradas idénticas y cierra cada tarea por separado. Se requieren tres pares, un ahorro mínimo del 15% por éxito verificado, la misma tasa de finalización o mejor y cero regresiones graves. Sin datos de uso se mantiene la política fija. No hay llamadas adicionales al modelo.
