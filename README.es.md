# Blindspot · v0.12.1

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot añade indicaciones breves a DeepSeek Harness según la tarea. Ayuda a DeepSeek 4.1 Flash 1214 a distinguir una consulta fallida de un resultado vacío, agrupar escrituras relacionadas y evitar que una respuesta tardía sobrescriba el estado actual.

`text` recuerda comprobar los límites del resaltado en búsquedas y los sufijos de nombres con longitud limitada.
`persist` comprueba que un fallo al guardar en local no deje mensajes de éxito ni saldos incorrectos.

La vista previa y `--explain` muestran los mismos identificadores, códigos de exclusión y longitud de las instrucciones (puntos de código Unicode y bytes UTF-8).

## Instalación

Comprueba con `dsh --version` que usas `0.3.0-rc.4`. Conserva el paquete en una carpeta fija, abre PowerShell allí y cambia `desktop` por el nombre de tu perfil. Para compilar desde el código fuente, ejecuta `npm run release` en el repositorio y abre `dist`.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-0.12.1.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

Reinicia DSH y selecciona `deepseek-account/deepseek-flash`. Se verificó este alias con la versión 1214. El complemento no puede detectar si el proveedor cambia el modelo asociado.

## Ejemplo

```text
/blindspot lang es
/blindspot preview Guarda los pedidos y los pagos en dos tablas de PostgreSQL
```

La vista previa explica por qué se eligió `atomic` y no cambia el estado de activación. Usa `/blindspot on` para activar el complemento en la sesión actual. Con `/blindspot preview` verás la última selección y las exclusiones. `/blindspot status` muestra las versiones y `/blindspot off` lo desactiva.

## Reglas de la sesión

Usa `/blindspot exclude atomic` para omitir una regla duplicada y `/blindspot include atomic` para restaurarla. Consulta los ID con `/blindspot status`. Usa `/blindspot reset` o desactiva el complemento para borrar las exclusiones.

## Idioma

Elige el idioma de la sesión con `/blindspot lang es`. El modo `auto` consulta primero DSH y después las variables de entorno. Si no hay un idioma compatible, usa inglés. La CLI de reglas admite `--lang`.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang es --task "Guarda los pedidos y los pagos en dos tablas de PostgreSQL"
```

## Actualizar, volver atrás o desinstalar

Conserva el paquete anterior. Instala el nuevo en el mismo perfil, reinicia y comprueba la versión. Para volver atrás, ejecuta los dos primeros comandos y reinicia. El último comando desinstala el complemento.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-0.12.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## Límites

Cada solicitud recibe hasta dos indicaciones con un máximo de 256 caracteres en total. Las palabras clave pueden dar lugar a errores de interpretación. No hay llamadas adicionales al modelo y el complemento no guarda el texto original. Las indicaciones cuentan como entrada. Evita duplicarlas en `AGENTS.md`. Aún no se ha medido el efecto sobre el código generado.
