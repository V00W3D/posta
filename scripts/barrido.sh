#!/bin/sh
# TYPE: Functional
# ROLE: Barrido visual de posta (verificación sin suites).
# RESPONSIBILITY: Loguearse, recorrer rutas, esperar hidratación y capturar.
# MAIN OPERATION: Una sola corrida reemplaza ~40 comandos manuales de triage.
# Uso: sh scripts/barrido.sh [ruta...]  (default: todas)
set -eu
BASE="${BASE:-http://127.0.0.1:1420}"
RUTAS="${*:-feed postas/nueva mensajes grupos admin ajustes guardados notificaciones user/admin}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-Admin1234!}"

agent-browser open "$BASE/login" >/dev/null 2>&1
agent-browser eval "(()=>{const f=document.querySelector('form');const ws=[...f.querySelectorAll('input')];const u=ws.find(i=>i.type==='text');const w=ws.find(i=>i.type==='password');const dd=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');dd.set.call(u,'$ADMIN_USER');u.dispatchEvent(new Event('input',{bubbles:true}));dd.set.call(w,'$ADMIN_PASS');w.dispatchEvent(new Event('input',{bubbles:true}));f.requestSubmit();return 'sent';})()" >/dev/null 2>&1
# Espera el login por evento (URL sale de /login), sin plazos fijos.
for i in $(seq 1 20); do
	u=$(agent-browser eval "location.href" 2>/dev/null | head -n 1)
	case "$u" in
		*"/login"*) sleep 1 ;;
		*) break ;;
	esac
done
echo "[barrido] sesión: $u"
me=$(agent-browser eval "fetch('http://127.0.0.1:8081/auth/me',{credentials:'include'}).then(r=>r.status)" 2>/dev/null | head -n 1)
echo "[barrido] /auth/me: $me"
[ "$me" = "200" ] || { echo "[barrido] LOGIN FALLIDO"; exit 1; }
# shellcheck disable=SC2086
for ruta in $RUTAS; do
	s=$(echo "$ruta" | tr '/' '-')
	agent-browser open "$BASE/$ruta" >/dev/null 2>&1
	for i in $(seq 1 20); do
		h=$(agent-browser eval "document.body.innerText.includes('Publicar')?'auth':(document.querySelectorAll('article').length>0?'datos':'nada')" 2>/dev/null | head -n 1 | tr -d '"')
		[ "$h" = "auth" ] || [ "$h" = "datos" ] && break
		h="nada"
		sleep 1
	done
	agent-browser screenshot "/tmp/barrido-$s.png" >/dev/null 2>&1
	echo "[barrido] $ruta -> /tmp/barrido-$s.png (estado: $h)"
done
