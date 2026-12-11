import { bearer, checkPassword, createSession, deleteSession, team } from "./_lib/auth.js";
import { body, HttpError, route, str } from "./_lib/http.js";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default route({
  // Público: qué formas de entrar hay y quiénes forman el equipo (solo los ids).
  GET: async () => ({
    password: true,
    google: Boolean(process.env.GOOGLE_CLIENT_ID),
    team: team().map(({ id }) => id),
  }),

  // Entrar eligiendo quién sos y con la contraseña de esa persona.
  POST: async (req) => {
    const b = body(req);
    const memberId = str(b.member, 40, "Persona");
    const password = str(b.password, 200, "Contraseña");
    if (!team().some((m) => m.id === memberId)) throw new HttpError(400, "Elegí quién sos");
    if (!(await checkPassword(memberId, password))) {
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
