<!-- TYPE: Functional
ROLE: Reservado histórico del membrete; el header ahora es margin-box nativo.
RESPONSIBILITY: No renderizar nada como contenido para evitar doble encabezado.
MAIN OPERATION: Retorna null visual (componente vacío de compatibilidad).
-->
<!-- Membrete retirado como contenido: el encabezado vive en @top-left/@top-right de documento.css. -->
<span style="display:none"></span>
