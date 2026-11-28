# Rutina: un chisme nuevo cada hora en YouTube (canal "promts")

Cada ejecución hace exactamente esto, de principio a fin, sin preguntar nada:

1. **Clonar** `https://github.com/Aimranouk/videos-metri` en `/home/claude/videos-metri` (`git clone --depth 1`).
2. **Leer lo ya publicado**: `ls guiones/` y abrir los guiones de las últimas 72 h (o los 15 más recientes). El nuevo tiene que ser distinto en tema, giro y título, y además cumplir la **regla de variedad** (abajo).
3. **Escribir el guion** en `guiones/AAAA-MM-DD-HHMM-<slug>.json` (formato abajo, hora de Madrid).
4. **Generar el vídeo**: `./run.sh guiones/<archivo>.json` (tarda 4–8 min la primera vez en una sesión nueva; dale timeout de 15 min). Sale en `videos/<archivo>.mp4`.
5. **Revisar 3 fotogramas** con ffmpeg (inicio, mitad, final): que se lean los subtítulos y no haya nada roto.
6. **Subir al repo**: `git add guiones videos && git commit -m "chisme: <título>" && git push origin main`.
7. **Programar en Metricool** (`createScheduledPost`) para dentro de 10 minutos:
   - `blogId`: `8151111` (marca "promts")
   - `media`: `["https://raw.githubusercontent.com/Aimranouk/videos-metri/main/videos/<archivo>.mp4"]`
   - `providers`: `[{"network":"youtube"}]`
   - `youtubeData`: `{"title": "<título gancho, máx 70 caracteres> #shorts", "type": "short", "privacy": "public", "madeForKids": false, "category": "COMEDY", "tags": ["chisme","shorts","animacion","humor","palomas"]}`
   - `text`: descripción de 1–2 líneas + `#shorts #chisme #animacion #humor`
   - `autoPublish`: true, `publicationDate.timezone`: `Europe/Madrid`
8. **Limpiar**: cuando Metricool devuelva el post con `media` en `static.metricool.com` (ya tiene su copia), borra el MP4 del repo: `git rm videos/<archivo>.mp4 && git commit -m "limpieza" && git push`. El guion se queda en `guiones/` como historial.

Si algo falla (render, push o Metricool), no reintentes en bucle: un reintento como mucho y termina dejando escrito qué falló.

## Regla de variedad (obligatoria)

Nunca dos vídeos seguidos que se parezcan. Respecto al guion **anterior**:
- **Cambia de formato**: si el anterior fue `palomas`, este es `chat`, y al revés.
- Si toca `palomas`: `barrio`, `mood` y al menos 2 de los 3 personajes del `cast` distintos al último vídeo de palomas. Usa los 24 barrios antes de repetir ninguno: mira en `guiones/` cuáles han salido en los últimos 24 vídeos de palomas y elige uno que no esté.
- Si toca `chat`: `theme`, nombre del grupo y miembros distintos al último chat.
- En 72 h no repitas ningún tema (bodas, herencias, paquetes…) ni ningún tipo de giro final.
- Cambia también la estructura narrativa entre: teléfono roto, confesión, debate, "nadie sabía que…", "parte 1/parte 2", investigación de detective, y malentendido.

## Formato del guion — palomas

```json
{
  "title": "La boda del 3ºB",
  "mood": "noche",
  "barrio": "la-cuesta",
  "cast": ["toni", "rosi", "pepe"],
  "lines": [
    {"who": "narrador", "text": "Este chisme dio la vuelta al barrio en diez minutos."},
    {"who": "toni", "to": "rosi", "mode": "whisper", "text": "Rosi... la del tercero B se casa el sábado.", "bubble": "¡SE CASA!", "react": ["rosi"]},
    {"who": "pepe", "mode": "shout", "text": "¡¡Y el novio se ha enterado en mitad de la boda!!", "bubble": "¡ESCÁNDALO!", "react": ["toni", "rosi"]}
  ],
  "outro": "¿Tú también lo habrías contado?"
}
```

- `"format": "palomas"` (o sin campo).
- `"barrio"` (24, cada uno con su sitio, su fondo y sus colores; usa el campo `barrio`, no `set`):
  `calle-mayor` (cable, ciudad), `los-tejados` (tejado, ciudad), `el-cuarto` (balcón con ropa tendida, ciudad), `el-parque` (banco y farola), `paseo-maritimo` (barandilla, mar), `el-puerto` (muelle, contenedores), `el-mercado` (toldo de frutería, casco antiguo), `plaza-mayor` (fuente, casco antiguo), `la-urba` (valla blanca, adosados), `pueblo-blanco` (valla, pueblo en la colina), `tejados-pueblo` (tejado, pueblo), `la-cuesta` (cable, pueblo), `parque-infantil` (banco, adosados, globos), `apartamentos-playa` (balcón, mar), `el-chiringuito` (toldo, mar, guirnalda), `la-rotonda` (fuente, ciudad), `la-lonja` (cable, puerto), `las-torres` (tejado, casco antiguo), `casco-antiguo` (balcón, casco antiguo), `el-descampado` (valla, ciudad), `la-alameda` (banco, pueblo), `el-faro` (muelle, mar con faro), `el-mercadillo` (toldo, ciudad, globos), `fuente-pueblo` (fuente, pueblo, guirnalda).
  Que la historia encaje con el sitio: en `el-mercado` el chisme es de la frutera, en `el-faro` del farero, en `parque-infantil` de las madres del parque…
- `"cast"`: 3 de `paco` (gris), `lola` (rosa, lazo), `mari` (beige, flor), `toni` (blanco, gafas de sol), `rosi` (negra, gafas rojas), `pepe` (oscuro, gorra), `carmen` (lila, gafas).
- `who`: `narrador` o uno de los 3 del `cast`.
- `mode`: `normal`, `whisper` (se acerca y cuchichea tapándose con el ala), `shout` (grita: plumas, temblor, flash).
- `to`: a quién le habla. `bubble`: 1–3 palabras en mayúsculas que salen en un bocadillo. `react`: quién se escandaliza.
- `mood`: `atardecer`, `noche` o `manana`. Ve rotando.
- Números y siglas escritos como se pronuncian en `text` ("tercero B", no "3ºB"). En `title` sí puede ir "3ºB".

## Formato del guion — chat

```json
{
  "format": "chat",
  "title": "El paquete del 2ºA",
  "group": "Vecinos Portal 7",
  "theme": "chicle",
  "members": [{"name": "Encarna", "color": "#e0457a", "voz": "abuela"}, {"name": "Rubén", "color": "#2d7be0", "voz": "chico"}, {"name": "Maite", "color": "#1f8f6a", "voz": "mujer"}],
  "lines": [
    {"who": "narrador", "text": "Hoy, 23:47. Alguien escribe en el grupo de vecinos."},
    {"who": "Encarna", "text": "¿Alguien ha visto el paquete ENORME del segundo A?"},
    {"who": "Rubén", "mode": "shout", "text": "¡¿Cómo que se movía?!"},
    {"who": "Encarna", "mode": "deleted", "text": "Yo creo que es un cocodrilo."}
  ],
  "outro": "¿Qué crees que había en el paquete?"
}
```
- `theme`: `menta`, `noche`, `chicle`, `cielo`. `voz`: `mujer`, `chica`, `abuela`, `hombre`, `chico`, `abuelo`.
- `mode`: `normal`, `shout` (mensaje amarillo en mayúsculas y temblor) o `deleted` (se lee y luego pasa a "Este mensaje fue eliminado"). `react: ["Nombre"]` añade la reacción "¡¿QUÉ?!".
- Grupos y nombres inventados y variados (grupo de vecinos, de la familia, del trabajo, de clase, de la boda, del gimnasio…). 2–4 miembros. Mensajes de una o dos líneas.

## Cómo tiene que ser el chisme (esto es lo que hace que se vea hasta el final)

- **Gancho en la primera frase**, que ya enganche: "Este chisme dio la vuelta al barrio en diez minutos", "Nadie en el edificio sabía lo del 5ºA… hasta hoy".
- **Escalada**: el chisme crece al pasar de paloma en paloma (teléfono roto), cada vez más fuerte.
- **Un grito** en el clímax (`shout`) y **un giro final** que nadie espera (era una peli, era el gato, la que lo contó es la culpable, era al revés…).
- **Remate cómico** en la última frase y `outro` con pregunta para comentar.
- 8–12 frases, frases cortas (máx. ~14 palabras), 25–40 s en total.
- Temas de chisme fuerte pero de barrio: parejas, bodas, herencias, vecinos, la lotería, el jefe, el portero, una mudanza misteriosa, un paquete que no es suyo, la suegra… Picante sí; contenido sexual explícito, insultos o violencia no.
- **Todo inventado.** Nunca personas reales, famosos, marcas ni lugares reconocibles.
- Español de España, coloquial, con gracia.
