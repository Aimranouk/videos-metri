# Rutina diaria: el vídeo "estrella", diseñado desde cero

Una vez al día se hace un Short con un **mundo, unos personajes y un estilo nuevos**, que no se parezcan a nada de lo publicado. Es el que tiene que poder hacerse viral.

1. Clona `https://github.com/Aimranouk/videos-metri` (`--depth 1`) en `/home/claude/videos-metri`.
2. Mira `estrellas/` (un `.md` por vídeo estrella ya hecho, con su idea y su estilo). El de hoy no puede repetir mundo, especie o estética, ni el tipo de historia.
3. Lee `engine/AGENTS.md`, el skill `engine/.claude/skills/papermotion/` y `engine/docs/field-notes.md`. **No abras otros `engine/examples/`**: si los miras, acabas copiando su reparto y sus planos.
4. Inventa un chisme fuerte y nuevo, para 10–35 años: gancho en el primer segundo, escalada, giro y remate. Debe ser 100% inventado, sin personas ni marcas reales. Dura 25–40 s, en vertical 1080×1920.
5. Escribe las frases en `estrellas/AAAA-MM-DD-guion.json`, con el formato de `--solo-voces`: `lines` con `who`, `text`, `mode`, `pausa` y `gap` opcionales, y `voces` con `{nombre: mujer|chica|abuela|hombre|chico|abuelo}` (narrador y paco/lola/mari ya existen). Ejecuta `cd engine && KOKORO_DIR=../.tts python3 tools/chisme.py --solo-voces ../estrellas/AAAA-MM-DD-guion.json ../estrellas/AAAA-MM-DD/`. Antes, en una sesión nueva, ejecuta `./run.sh` una vez con cualquier guion de `guiones/` para instalar todo, o instala a mano igual que hace `run.sh`.
6. Construye la escena nueva en `engine/examples/<slug>/` y regístrala en `engine/examples/catalog.ts`. Los tiempos de acción y subtítulos salen de `timings.json`, importado como JSON. Pon subtítulos grandes con la palabra activa resaltada, barra de progreso arriba y título-cinta. El sonido lo genera la escena (efectos y música), sin voces.
7. Revisa con `pnpm grab <slug> …` antes de renderizar: personajes legibles, nada cortado, subtítulos sin tapar caras. Corrige y vuelve a mirar.
8. Renderiza con `pnpm render <slug>` y mezcla con `python3 tools/chisme.py --mezcla out/<slug>.mp4 ../estrellas/AAAA-MM-DD/voices.wav ../videos/AAAA-MM-DD-estrella-<slug>.mp4`.
9. Escribe `estrellas/AAAA-MM-DD.md` (idea, mundo, estilo y paleta en 5 líneas). Haz commit de todo (escena, guion, md y vídeo) y push a main.
10. Programa en Metricool igual que en `RUTINA.md` (blogId 8151111, YouTube Short) para las **20:30 de hoy**, hora de Madrid, la franja con más audiencia. Si ya han pasado, prográmalo para dentro de 15 min. Después borra el MP4 del repo (`git rm`), como en la rutina horaria.

Si algo falla, haz un reintento como mucho y termina explicando qué falló.
