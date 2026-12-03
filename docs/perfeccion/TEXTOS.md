# Textos de la interfaz

Regla única: **si el texto repite lo que el control ya dice, o explica lo que se
ve en la pantalla, sobra.** Se borra. Si el texto dice algo que el usuario no
puede deducir —qué pasa después, dónde aparece, qué se pierde— se queda, y se
escribe en una línea.

## Lo que se fue

| dónde | texto | por qué |
|---|---|---|
| Perfil · Foto | «Subí un archivo o pegá una URL. Si la vaciás, se borra.» | el campo ya tiene «Elegir imagen» y «O pegá una URL»; «si la vaciás, se borra» describe lo obvio |
| Perfil · ayuda | «La foto y la bio se ven en tu perfil. Tus datos visibles ayudan a que te encuentren en la búsqueda.» | no decía nada concreto |
| Crear grupo | «Las reglas viajan con el grupo cuando la API las soporte…» | nota de desarrollo expuesta al usuario; además el campo no se guardaba |
| Crear grupo | «Tu comunidad con su propio espacio.» | folleto |
| Crear grupo | «Crear un grupo» arriba de «Crear grupo» | el mismo rótulo dos veces |
| Publicar · mercado/evento | «El mercado pide foto, precio y operación: se valida al publicar.» | enumera los campos que están a la vista |
| Zona de peligro | «— pide confirmación» | toda acción destructiva pide confirmación; decirlo no informa |

| Sesiones | «Lo que envía el aparato» | se llama User-Agent; el resto era rodeo |
| Sesiones | «Datos técnicos», «Cliente», «Primera vez» | «Detalles», «Tipo», «Primer acceso» |
| Ajustes · ayuda | «Qué ve la gente», «Dónde llegan» | «Visibilidad», «Canales» |
| Alta | «Un usuario, un correo y listo: ya podés publicar» | «Necesitás un usuario y un correo.» |

### Estados vacíos

Un estado vacío dice **el hecho**, en una línea. Nada de segunda línea con
consejos: «Todavía no guardaste nada» + «Guardá publicaciones para encontrarlas
después» sobra entero, porque la pantalla ya es Guardados y el usuario sabe qué
hace ahí. Tampoco se especula con motivos («capaz se borró, venció…»): si no se
sabe por qué, no se escribe.

Tampoco hay imperativos de ánimo: «Contá algo de tu barrio y rompé el hielo»
no dice nada del estado de la cuenta, sólo arenga. El perfil propio vacío dice
que no publicó nada y ofrece el botón de publicar, que ya es la acción.

`ViewState` no dibuja el párrafo cuando `textVacio` viene vacío: el bloque se
apoya en el título y, si hace falta, en su botón.

## La regla, en una línea

Cada palabra tiene que ser la que usaría alguien del oficio explicándole algo a
otro: `User-Agent`, `IP`, `sesión`, `dispositivo`. Nada de «aparato», «lo que»,
«cosas», «un poco», «de forma», «a través de», ni frases que anuncian lo que la
pantalla ya muestra.

## Lo que quedó y por qué

- **Ajustes · ayuda lateral**: dice qué ve un tercero y dónde («tu foto y tu
  nombre van en cada publicación; la bio y los datos extra, sólo en tu perfil»),
  dónde llegan los avisos y qué cierra cambiar la contraseña. Son consecuencias,
  no descripciones.
- **Estados vacíos**: título corto + una línea que dice qué hacer o qué va a
  pasar. Nunca dos frases diciendo lo mismo.
- **Errores**: qué pasó y qué hacer, sin culpar al usuario.

## Cómo se revisa

Los textos de más de 45 caracteres de las pantallas se pueden listar de una:

    rg -o '>[^<>{}\n]{45,}<' --glob '*.svelte' frontend/src | rg -v carpeta

Cada uno se lee y se decide: se queda, se acorta o se borra. Los de la carpeta
del TFI quedan afuera: son prosa de documento, no microcopy.
