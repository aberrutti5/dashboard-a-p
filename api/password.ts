import { checkPassword, requireMember, setPassword } from "./_lib/auth.js";
import { body, HttpError, route, str } from "./_lib/http.js";

// Cambiar la contraseña propia (desde Ajustes). Pide la actual para confirmar.
export default route({
  POST: async (req) => {
    const me = await requireMember(req);
    const b = body(req);
    const current = str(b.current, 200, "Contraseña actual");
    const next = str(b.next, 200, "Contraseña nueva");
    if (next.length < 4) throw new HttpError(400, "La contraseña nueva tiene que tener al menos 4 caracteres");
    if (next === "0000") throw new HttpError(400, "Elegí una contraseña distinta de la inicial");
    if (!(await checkPassword(me.id, current))) throw new HttpError(400, "La contraseña actual no es correcta");
    await setPassword(me.id, next);
    return { ok: true };
  },
});
