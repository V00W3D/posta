# posta-cli

Posta por terminal: la red social usable sin navegador. Cero dependencias, solo `fetch` de Bun.

```sh
bun --filter posta-cli cli -- login --user <nombre>
bun --filter posta-cli cli -- feed --canal mercado --q arboles
bun --filter posta-cli cli -- publicar --canal global --texto "hola desde la terminal"
```

Comandos: `login`, `logout`, `feed`, `ver`, `publicar`, `comentar`, `mensajes`,
`leer`, `notis`, `perfil`, `seguir`, `dejar`, `reportar`. Ayuda: `posta` sin args.

Variables: `POSTA_BASE` (backend, defecto `http://127.0.0.1:8081`),
`POSTA_ORIGIN` (origen declarado, defecto el front dev),
`POSTA_SESION` (archivo de sesión, defecto `~/.config/posta/sesion`).
