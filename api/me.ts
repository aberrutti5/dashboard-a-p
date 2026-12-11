import { requireMember, team } from "./_lib/auth.js";
import { route } from "./_lib/http.js";

// Quién soy y quiénes forman el equipo (para asignar tareas).
export default route({
  GET: async (req) => {
    const me = await requireMember(req);
    return { me: { id: me.id }, team: team().map(({ id }) => ({ id })) };
  },
});
