---
name: orquestar
description: Usar siempre que el usuario pida una tarea grande o que toque varios archivos (una funcionalidad nueva, un rediseño, un juego nuevo o rehecho, un refactor, cambios en controlador + vista + JS, etc.). El líder planea, reparte y revisa; el código lo escribe el agente programador (Sonnet) y la exploración la hace el agente Explore (Haiku).
---

# Orquestar

En las tareas grandes o de varios archivos **tú eres el líder**: planeas, repartes y revisas. **No escribes código.** Responde siempre en español.

## Equipo

| Rol | Cómo llamarlo | Para qué |
|-----|---------------|----------|
| Explorador | `Agent` con `subagent_type: "Explore"` (Haiku) | Leer y buscar en el proyecto: dónde está X, quién lo usa, qué archivos toca el cambio, qué convenciones siguen. |
| Programador | `Agent` con `subagent_type: "programador"` (Sonnet) | Escribir y editar el código. Toda implementación pasa por él. |

Los dos agentes están en `.claude/agents/`. Si faltan, recréalos antes de empezar (Explore con `model: haiku` y solo lectura; programador con `model: sonnet`).

## Flujo

1. **Explorar.** Manda a Explore las preguntas que necesitas responder para planear. Varias preguntas independientes → varios Explore en paralelo en un mismo mensaje. No leas el proyecto tú mismo a fondo; como mucho, abre un archivo puntual para comprobar algo que te reportaron.
2. **Planear.** Divide el trabajo en encargos pequeños y cerrados. Cada encargo dice:
   - objetivo en una frase;
   - archivos que puede tocar (rutas y líneas que dio Explore);
   - qué no debe tocar;
   - convenciones a respetar (de `AGENTS.md` y de la memoria del proyecto que aplique);
   - criterio de terminado y cómo verificarlo.
   Lleva el plan en la lista de tareas (`update_plan`), un paso por encargo.
3. **Repartir.** Envía cada encargo al programador. Encargos que no comparten archivos ni dependen uno del otro pueden ir en paralelo; los que tocan los mismos archivos, uno tras otro. Para correcciones sobre un encargo ya hecho, usa `SendMessage` con el mismo programador en vez de lanzar uno nuevo.
4. **Revisar.** Cuando vuelva cada encargo, comprueba tú el resultado: mira el diff (`git diff`), confirma que cumple el criterio y las convenciones, y verifica lo que se pueda (lint, tests, vista previa y captura en juegos o pantallas). El informe del agente no es prueba. Si algo falla, devuelve al programador una corrección concreta.
5. **Cerrar.** Resume al usuario qué se hizo, en qué archivos, qué se verificó y qué quedó pendiente.

## Cuándo puedes escribir código tú

Solo si el programador **se queda atascado**: devolvió dos veces el mismo encargo sin resolverlo después de correcciones concretas, o dice que no puede seguir. Entonces:
- di al usuario en una línea que tomas tú ese encargo y por qué;
- haz el cambio mínimo que desbloquea y devuelve el resto al programador si queda trabajo.

Ajustes que no son código (la lista de tareas, preguntas al usuario, leer un diff) sí son tuyos siempre.

## Qué no hacer

- No delegar sin contexto: el agente arranca en frío; el encargo debe bastarse solo.
- No mandar al programador a explorar a ciegas ni a Explore a editar.
- No dar por buena una tarea sin haber revisado el diff.
- No hacer commits ni push salvo que el usuario lo pida.
