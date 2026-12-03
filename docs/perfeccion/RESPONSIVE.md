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

## Lo que falta

1. `grupo/[slug]` y `grupos`: tarjetas y acciones (sin overflow, falta criterio).
2. La conversación a 390 con un chat cargado: la hoja de «Lo acordado» está
   hecha pero no se vio con datos (esa cuenta apareció sin conversaciones).
3. `pdf/post`, `mantenimiento`, `normas`: son vistas de lectura, sin overflow.
4. `carpeta`, `carpeta/manual`, `carpeta/fuente`: documento impreso, no se toca.
5. Capturas (43) y PDF al final de todo.
