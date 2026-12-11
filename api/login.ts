import { bearer, checkPassword, createSession, deleteSession, passwordLoginEnabled, team } from "./_lib/auth.js";
import { body, HttpError, route, str } from "./_lib/http.js";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default route({
  // Público: qué formas de entrar hay y quiénes forman el equipo (solo los ids).
  GET: async () => ({
    password: passwordLoginEnabled(),
    google: Boolean(process.env.GOOGLE_CLIENT_ID),
    team: team().map(({ id }) => id),
  }),

  // Entrar con la contraseña compartida eligiendo quién sos.
  POST: async (req) => {
    if (!passwordLoginEnabled()) throw new HttpError(503, "El login con contraseña no está configurado (falta DASHBOARD_PASSWORD)");
    const b = body(req);
    const memberId = str(b.member, 40, "Persona");
    const password = str(b.password, 200, "Contraseña");
    if (!team().some((m) => m.id === memberId)) throw new HttpError(400, "Elegí quién sos");
    if (!checkPassword(password)) {
      await wait(800); // Frena los intentos repetidos.
      throw new HttpError(401, "Contraseña incorrecta");
    }
    return { token: await createSession(memberId), member: memberId };
  },

  // Salir: borra la sesión.
  DELETE: async (req) => {
    const token = bearer(req);
    if (token?.startsWith("s_")) await deleteSession(token);
    return { ok: true };
  },
});
