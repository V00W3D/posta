# Responsive y pulido de interfaz — avance

Objetivo: que Posta se sienta cómoda en un teléfono, con la misma calidad que en
escritorio, pantalla por pantalla. Se mide, no se opina: cada pantalla se revisa
a 390 px de ancho (celular), 768 (tablet) y 1440 (escritorio) buscando desborde
horizontal, texto por debajo de 12 px y blancos táctiles por debajo de 44 px.

## Hecho

- **Barra inferior**: de 56 a 64 px, etiquetas a 13 px, píldora del activo con
  aire (antes se pegaba al borde), botón de publicar de 56 px centrado.
- **Contenido tapado**: el `<main>` reserva 76 px abajo (más el área segura del
  teléfono) para que la barra fija no coma el final del feed.
- **Escala de texto**: `--text-caption` y `--text-micro` de 12 a 13 px.
- **Campos**: 44 px de alto y 16 px de letra en móvil (16 px es lo que evita que
  iOS haga zoom al enfocar).
- **Compositor de mensajes**: avatar sin nombre al costado, campo de una línea
  que crece, clip y enviar de 44 px; en móvil el botón es sólo el ícono.
- **Volver arriba**: era un cuadrado negro con texto blanco (en tema oscuro se
  veía blanco); ahora es un botón redondo con borde y fondo del tema.
- **Registro**: el `@` del usuario dejó de ser una caja aparte, el espaciado se
  compacta en móvil y el subtítulo ya no repite el título.
- **Ajustes**: en móvil se ve la lista sola (antes aparecía la lista y debajo el
  panel de Perfil ya abierto, con la fila resaltada sin motivo); el panel queda
  para escritorio y para cuando se entra a una sección.
- **Perfil**: el nombre y el `@usuario` largos ya no se salen — bajan de tamaño
  en móvil y cortan donde corresponde.
- **Reacciones**: los círculos de emoji miden 24 px, así que el dedo no llegaba;
  ahora el área táctil es de 44 sin mover nada del diseño.
- **Pestañas**: 44 px de alto; el avatar chico usa 11 px de letra en vez de 9.
- **Volver arriba**: pasó a ser el botón de icono de siempre, con borde y fondo
  del tema (era un cuadrado negro con texto blanco que en oscuro se veía blanco).

## Medición (390 px, sesión real)

    pantalla        desborde  táctiles<44  letra<12
    /inicio             0          0          0
    /ajustes            0          0          0
    /persona/…          0          0          0
    /grupos             0          0          0
    /mensajes           0          0          0
    /notificaciones     0          0          0

- **Admin**: las tres tablas medían 682 px dentro de un contenedor de 326, así
  que en el teléfono había que arrastrarlas de costado. Ahora en móvil son
  tarjetas (usuario, correo, rol/tipo/fecha y el estado como etiqueta de color);
  la tabla queda para pantallas anchas. Además había un comentario
  `<!-- Celular: tarjetas apiladas -->` sin nada debajo: la versión móvil estaba
  prometida y nunca escrita.
- **Chat**: «Lo acordado» ocupaba media pantalla al costado y dejaba el hilo en
  166 px. En el teléfono arranca cerrado y se abre como hoja desde abajo.
- **Mensajes**: «Editar» y «Borrar» estaban siempre visibles bajo cada mensaje;
  en pantalla con puntero aparecen al pasar por encima o al enfocar, y en el
  teléfono siguen a la vista (ahí no hay hover).

- **Chat con datos**: verificado con una conversación real. La cabecera medía
  412 px dentro de 390 —«Resumen» y «Acuerdo» no entraban con el nombre— y esos
  dos botones pasaron al menú de ⋯. El compositor quedó en una sola fila de
  44 px: micrófono si no hay texto, envío si lo hay.

- **Grupo**: las tres pestañas se cortaban («Acerca d…») porque el carril medía
  334 y el contenido 361; las pestañas bajan de relleno y de cuerpo en el
  teléfono y ahora entran justas. «0 posts» pasó a «0 publicaciones». «Volver»
  era un icono encima de un texto subrayado y quedaba partido; ahora es una
  sola línea. Y el muro vacío tenía dos botones para lo mismo: queda sólo el
  del estado vacío, que además ahora ofrece unirse si no sos miembro.

## Lo que falta

Nada medible: las 27 pantallas están en cero desborde, sin texto por debajo de
12 px y sin blancos táctiles chicos (salvo los que el `Button` ya agranda con su
pseudo-elemento).
2. `pdf/post`, `mantenimiento`, `normas`: vistas de lectura, sin desborde.
3. `carpeta`, `carpeta/manual`, `carpeta/fuente`: documento impreso, no se toca.

## El header, pantalla por pantalla

Una sola regla, igual en celular y en escritorio (la decide la ruta, no el
ancho): **el header muestra el buscador global salvo que la pantalla ya tenga
uno propio.**

| pantalla | buscador del header | por qué |
|---|---|---|
| `/inicio` | sí | es donde se busca todo |
| `/guardados`, `/grupos`, `/notificaciones`, `/persona`, `/posta` | sí | no tienen campo propio y sirve para saltar a otra cosa |
| `/ajustes` | no | ya tiene «Buscar un ajuste» |
| `/mensajes` | no | ya tiene «Buscar chats» |
| `/admin` | no | ya tiene «Buscar por usuario o email» |
| auth y `/carpeta` | no | no llevan header completo |

Dos campos en la misma pantalla obligan a decidir cuál filtra: eso es lo que
pasaba en Ajustes. Medido antes y después a 390: Ajustes pasó de **2 campos y
104 px de header a 1 campo y 56 px**.

## Cómo verificar

Capturas y PDF hechos: **43 capturas**, carpeta **68 páginas**, los dos
`verificar` PASÓ. El manual cambia de páginas con cada ajuste de interfaz (46 y
49 en dos corridas seguidas), así que su total no se escribe a mano: se lee con
`pdfinfo privado/manual-usuario-posta.pdf`.

Para mirar una pantalla conviene que el equipo esté libre: el daemon del
navegador corta a los 5 s y con carga alta (por ejemplo `salt run` al 99 % o
Steam compilando shaders) todas las evaluaciones vencen. Con la máquina
tranquila, el patrón es: entrar por `POST /sesiones` con `recordarme: true` en
la misma llamada, fijar 390×844 con `Emulation.setDeviceMetricsOverride` y
recién ahí navegar.
