import { requireMember, team, usesInitialPassword } from "./_lib/auth.js";
import { route } from "./_lib/http.js";

// Quién soy, si todavía uso la contraseña inicial y quiénes forman el equipo.
export default route({
  GET: async (req) => {
    const me = await requireMember(req);
    return {
      me: { id: me.id, initialPassword: await usesInitialPassword(me.id) },
      team: team().map(({ id }) => ({ id })),
    };
  },
});
