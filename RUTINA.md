# Rutina: un chisme nuevo cada hora en YouTube (canal "promts")

Cada ejecución hace exactamente esto, de principio a fin, sin preguntar nada:

1. **Clonar** `https://github.com/Aimranouk/videos-metri` en `/home/claude/videos-metri` (`git clone --depth 1`).
2. **Leer los títulos ya publicados**: `ls guiones/` y abrir los 15 más recientes. El nuevo chisme tiene que ser distinto en tema, giro y título.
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

## Formato del guion

```json
{
  "title": "La boda del 3ºB",
  "mood": "noche",
  "lines": [
    {"who": "narrador", "text": "Este chisme dio la vuelta al barrio en diez minutos."},
    {"who": "paco", "to": "lola", "mode": "whisper", "text": "Lola... la del tercero B se casa el sábado.", "bubble": "¡SE CASA!", "react": ["lola"]},
    {"who": "mari", "mode": "shout", "text": "¡¡Y el novio se ha enterado en mitad de la boda!!", "bubble": "¡ESCÁNDALO!", "react": ["paco", "lola"]}
  ],
  "outro": "¿Tú también lo habrías contado?"
}
```

- `who`: `narrador`, `paco`, `lola`, `mari` (las tres palomas del cable del barrio).
- `mode`: `normal`, `whisper` (se acerca y cuchichea tapándose con el ala), `shout` (grita: plumas, temblor, flash).
- `to`: a quién le habla. `bubble`: 1–3 palabras en mayúsculas que salen en un bocadillo. `react`: quién se escandaliza.
- `mood`: `atardecer`, `noche` o `manana`. Ve rotando.
- Números y siglas escritos como se pronuncian en `text` ("tercero B", no "3ºB"). En `title` sí puede ir "3ºB".

## Cómo tiene que ser el chisme (esto es lo que hace que se vea hasta el final)

- **Gancho en la primera frase**, que ya enganche: "Este chisme dio la vuelta al barrio en diez minutos", "Nadie en el edificio sabía lo del 5ºA… hasta hoy".
- **Escalada**: el chisme crece al pasar de paloma en paloma (teléfono roto), cada vez más fuerte.
- **Un grito** en el clímax (`shout`) y **un giro final** que nadie espera (era una peli, era el gato, la que lo contó es la culpable, era al revés…).
- **Remate cómico** en la última frase y `outro` con pregunta para comentar.
- 8–12 frases, frases cortas (máx. ~14 palabras), 25–40 s en total.
- Temas de chisme fuerte pero de barrio: parejas, bodas, herencias, vecinos, la lotería, el jefe, el portero, una mudanza misteriosa, un paquete que no es suyo, la suegra… Picante sí; contenido sexual explícito, insultos o violencia no.
- **Todo inventado.** Nunca personas reales, famosos, marcas ni lugares reconocibles.
- Español de España, coloquial, con gracia.
