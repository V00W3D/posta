// TYPE: Declarative/Data
// ROLE: Diagramas de la carpeta como SVG inline.
// RESPONSIBILITY: Una constante por figura con paleta --doc-* fija e
//                  independiente del tema; textos ≥12px (9pt) y marcadores únicos.
// DEFINES: FIGURAS (usecase, capas, auth, gantt, der, zona).

const INK = 'var(--doc-tinta)';
const PAPER = 'var(--doc-papel)';
const MUTED = 'var(--doc-tenue)';
const LINE = 'var(--doc-filete)';
const BRAND = 'var(--doc-acento)';
const FONT = 'font-family="Figtree, sans-serif"';

const usecase = `<svg viewBox="0 0 672 300" ${FONT} role="img" aria-label="Casos de uso por actor">
<text x="96" y="24" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">Visitante</text>
<text x="416" y="24" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">Vecino registrado</text>
<line x1="96" y1="34" x2="96" y2="290" stroke="${LINE}"/>
<line x1="416" y1="34" x2="416" y2="290" stroke="${LINE}"/>
<ellipse cx="256" cy="70" rx="105" ry="20" fill="${PAPER}" stroke="${INK}"/>
<text x="256" y="74" text-anchor="middle" font-size="12" fill="${INK}">CU-03 Buscar y filtrar</text>
<ellipse cx="256" cy="115" rx="105" ry="20" fill="${PAPER}" stroke="${INK}"/>
<text x="256" y="119" text-anchor="middle" font-size="12" fill="${INK}">CU-06 Verificar zona</text>
<ellipse cx="416" cy="160" rx="130" ry="20" fill="${PAPER}" stroke="${BRAND}"/>
<text x="416" y="164" text-anchor="middle" font-size="12" fill="${INK}">CU-01 Registrarse / login</text>
<ellipse cx="416" cy="205" rx="130" ry="20" fill="${PAPER}" stroke="${BRAND}"/>
<text x="416" y="209" text-anchor="middle" font-size="12" fill="${INK}">CU-02 Publicar posta</text>
<ellipse cx="416" cy="250" rx="130" ry="20" fill="${PAPER}" stroke="${BRAND}"/>
<text x="416" y="254" text-anchor="middle" font-size="12" fill="${INK}">CU-04 Resolver · CU-05 Dar de baja</text>
</svg>`;

const capas = `<svg viewBox="0 0 672 260" ${FONT} role="img" aria-label="Capas del backend">
<rect x="186" y="10" width="300" height="44" rx="3" fill="${PAPER}" stroke="${INK}"/>
<text x="336" y="28" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">contracts/ — I/O + método + ruta + acceso</text>
<text x="336" y="43" text-anchor="middle" font-size="12" fill="${MUTED}">un caso de uso = un contrato</text>
<rect x="186" y="74" width="300" height="44" rx="3" fill="${PAPER}" stroke="${INK}"/>
<text x="336" y="92" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">handlers/ — negocio</text>
<text x="336" y="107" text-anchor="middle" font-size="12" fill="${MUTED}">operación por contrato</text>
<rect x="186" y="138" width="300" height="44" rx="3" fill="${PAPER}" stroke="${INK}"/>
<text x="336" y="156" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">repositories/ — queries por dominio</text>
<text x="336" y="171" text-anchor="middle" font-size="12" fill="${MUTED}">postas · zones · session</text>
<rect x="186" y="202" width="300" height="44" rx="3" fill="${PAPER}" stroke="${BRAND}"/>
<text x="336" y="220" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">PostgreSQL — 15 tablas + vistas + triggers</text>
<text x="336" y="235" text-anchor="middle" font-size="12" fill="${MUTED}">http/ monta y traza; db/ conecta</text>
<line x1="336" y1="54" x2="336" y2="74" stroke="${INK}" marker-end="url(#fl-capas)"/>
<line x1="336" y1="118" x2="336" y2="138" stroke="${INK}"/>
<line x1="336" y1="182" x2="336" y2="202" stroke="${INK}"/>
<defs><marker id="fl-capas" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="none" stroke="${INK}"/></marker></defs>
</svg>`;

const auth = `<svg viewBox="0 0 672 120" ${FONT} role="img" aria-label="Flujo de petición autenticada">
<rect x="5" y="35" width="110" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="60" y="59" text-anchor="middle" font-size="12" fill="${INK}">Cliente</text>
<rect x="140" y="35" width="150" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="215" y="52" text-anchor="middle" font-size="12" fill="${INK}">POST /login</text><text x="215" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">argon2 + sesión</text>
<rect x="315" y="35" width="150" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="390" y="52" text-anchor="middle" font-size="12" fill="${INK}">Bearer → AuthUser</text><text x="390" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">hash SHA-256 en base</text>
<rect x="490" y="35" width="165" height="40" rx="3" fill="${PAPER}" stroke="${BRAND}"/><text x="572" y="52" text-anchor="middle" font-size="12" fill="${INK}">Handler + repositorio</text><text x="572" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">200 {data} o {error}</text>
<line x1="115" y1="55" x2="140" y2="55" stroke="${INK}"/>
<line x1="290" y1="55" x2="315" y2="55" stroke="${INK}"/>
<line x1="465" y1="55" x2="490" y2="55" stroke="${INK}"/>
</svg>`;

const gantt = `<svg viewBox="0 0 672 190" ${FONT} role="img" aria-label="Gantt por etapas">
<text x="150" y="18" text-anchor="middle" font-size="12" fill="${MUTED}">16/09</text>
<text x="300" y="18" text-anchor="middle" font-size="12" fill="${MUTED}">17/09</text>
<text x="450" y="18" text-anchor="middle" font-size="12" fill="${MUTED}">18/09</text>
<text x="590" y="18" text-anchor="middle" font-size="12" fill="${MUTED}">19/09 → dic</text>
<text x="5" y="48" font-size="12" fill="${INK}">1. Modelo y base</text>
<rect x="150" y="36" width="150" height="16" rx="2" fill="${BRAND}"/>
<text x="5" y="78" font-size="12" fill="${INK}">2. API backend</text>
<rect x="300" y="66" width="150" height="16" rx="2" fill="${BRAND}"/>
<text x="5" y="108" font-size="12" fill="${INK}">3. Cliente web</text>
<rect x="150" y="96" width="300" height="16" rx="2" fill="${BRAND}"/>
<text x="5" y="138" font-size="12" fill="${INK}">4. Calidad y auditoría</text>
<rect x="450" y="126" width="140" height="16" rx="2" fill="${BRAND}"/>
<text x="5" y="168" font-size="12" fill="${INK}">5. Carpeta y defensa</text>
<rect x="560" y="156" width="70" height="16" rx="2" fill="none" stroke="${MUTED}" stroke-dasharray="3 2"/>
<text x="595" y="168" text-anchor="middle" font-size="12" fill="${MUTED}">?</text>
</svg>`;

const zona = `<svg viewBox="0 0 672 120" ${FONT} role="img" aria-label="Flujo de verificación de zona">
<rect x="5" y="35" width="110" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="60" y="59" text-anchor="middle" font-size="12" fill="${INK}">Click mapa</text>
<rect x="140" y="35" width="150" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="215" y="52" text-anchor="middle" font-size="12" fill="${INK}">GET /zona/verificar</text><text x="215" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">lat + lng</text>
<rect x="315" y="35" width="150" height="40" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="390" y="52" text-anchor="middle" font-size="12" fill="${INK}">ray casting</text><text x="390" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">polígono OSM</text>
<rect x="490" y="35" width="165" height="40" rx="3" fill="${PAPER}" stroke="${BRAND}"/><text x="572" y="52" text-anchor="middle" font-size="12" fill="${INK}">dentro / fuera</text><text x="572" y="66" text-anchor="middle" font-size="12" fill="${MUTED}">+ nombre de zona</text>
<line x1="115" y1="55" x2="140" y2="55" stroke="${INK}"/>
<line x1="290" y1="55" x2="315" y2="55" stroke="${INK}"/>
<line x1="465" y1="55" x2="490" y2="55" stroke="${INK}"/>
</svg>`;

const der = `<svg viewBox="0 0 672 560" ${FONT} role="img" aria-label="DER simplificado">
<text x="110" y="18" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">IDENTIDAD</text>
<text x="372" y="18" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">CONTENIDO</text>
<text x="587" y="18" text-anchor="middle" font-size="12" font-weight="bold" fill="${INK}">FUTURO</text>
<rect x="10" y="30" width="200" height="66" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="20" y="48" font-size="12" font-weight="bold" fill="${INK}">users</text><text x="20" y="62" font-size="12" fill="${MUTED}">PK id · username! · email!</text><text x="20" y="75" font-size="12" fill="${MUTED}">role_id → roles · borrado lógico</text><text x="20" y="88" font-size="12" fill="${MUTED}">nationality_id → nationalities</text>
<rect x="10" y="106" width="200" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="20" y="124" font-size="12" font-weight="bold" fill="${INK}">user_names</text><text x="20" y="138" font-size="12" fill="${MUTED}">user_id → users · kind · position</text><text x="20" y="151" font-size="12" fill="${MUTED}">(first/additional/last)</text>
<rect x="10" y="168" width="200" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="20" y="186" font-size="12" font-weight="bold" fill="${INK}">devices</text><text x="20" y="200" font-size="12" fill="${MUTED}">fingerprint SHA-256 único</text><text x="20" y="213" font-size="12" fill="${MUTED}">device_type_id → device_types</text>
<rect x="10" y="230" width="200" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="20" y="248" font-size="12" font-weight="bold" fill="${INK}">sessions</text><text x="20" y="262" font-size="12" fill="${MUTED}">user_id · device_id · token_hash!</text><text x="20" y="275" font-size="12" fill="${MUTED}">expiración + revocación</text>
<rect x="10" y="292" width="200" height="38" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="20" y="310" font-size="12" font-weight="bold" fill="${INK}">user_tokens</text><text x="20" y="323" font-size="12" fill="${MUTED}">user_id → users</text>
<rect x="10" y="340" width="200" height="38" rx="3" fill="${PAPER}" stroke="${LINE}"/><text x="20" y="358" font-size="12" fill="${MUTED}">roles · genders</text><text x="20" y="371" font-size="12" fill="${MUTED}">nationalities · device_types</text>
<rect x="252" y="30" width="240" height="66" rx="3" fill="${PAPER}" stroke="${BRAND}"/><text x="262" y="48" font-size="12" font-weight="bold" fill="${INK}">postas</text><text x="262" y="62" font-size="12" fill="${MUTED}">PK id · author_id → users</text><text x="262" y="75" font-size="12" fill="${MUTED}">categoria_id → categorias</text><text x="262" y="88" font-size="12" fill="${MUTED}">regla · resolved · borrado lógico</text>
<rect x="252" y="106" width="240" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="262" y="124" font-size="12" font-weight="bold" fill="${INK}">posta_items</text><text x="262" y="138" font-size="12" fill="${MUTED}">posta_id → postas</text><text x="262" y="151" font-size="12" fill="${MUTED}">(contenido adjunto)</text>
<rect x="252" y="168" width="240" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="262" y="186" font-size="12" font-weight="bold" fill="${INK}">categorias</text><text x="262" y="200" font-size="12" fill="${MUTED}">slug único · labels · icono</text><text x="262" y="213" font-size="12" fill="${MUTED}">accent_hex · sort_order</text>
<rect x="252" y="230" width="240" height="52" rx="3" fill="${PAPER}" stroke="${INK}"/><text x="262" y="248" font-size="12" font-weight="bold" fill="${INK}">zones</text><text x="262" y="262" font-size="12" fill="${MUTED}">boundary GeoJSON · nombre</text><text x="262" y="275" font-size="12" fill="${MUTED}">(Capital, OSM 3486117)</text>
<rect x="522" y="30" width="140" height="52" rx="3" fill="${PAPER}" stroke="${LINE}" stroke-dasharray="4 2"/><text x="532" y="48" font-size="12" fill="${MUTED}">posta_borradores</text><text x="532" y="62" font-size="12" fill="${MUTED}">author_id → users</text><text x="532" y="75" font-size="12" fill="${MUTED}">(agente futuro)</text>
<rect x="522" y="92" width="140" height="52" rx="3" fill="${PAPER}" stroke="${LINE}" stroke-dasharray="4 2"/><text x="532" y="110" font-size="12" fill="${MUTED}">posta_borrador_mensajes</text><text x="532" y="124" font-size="12" fill="${MUTED}">borrador_id → borradores</text><text x="532" y="137" font-size="12" fill="${MUTED}">(agente futuro)</text>
<text x="336" y="320" text-anchor="middle" font-size="12" fill="${MUTED}">Vistas: v_users_full · v_sessions_active · v_user_devices · v_postas_activas</text>
<text x="336" y="336" text-anchor="middle" font-size="12" fill="${MUTED}">Triggers: updated_at · borrado lógico · rol por defecto · rotación de sesión</text>
<text x="336" y="352" text-anchor="middle" font-size="12" fill="${MUTED}">Atributos principales; diccionario completo en el texto.</text>
</svg>`;

export const FIGURAS: Record<string, string> = {
	usecase,
	capas,
	auth,
	gantt,
	der,
	zona
};
