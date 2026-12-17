import type { Product } from "../src/products.js";
import { requireMember } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { route } from "./_lib/http.js";

// Productos que podemos ofrecer. Uso interno: solo con sesión, y el contenido vive solo en la tabla `products`
// (no en el repo, que es público). Para cambiarlos, ver paginas-web/productos/LEEME.md (fuera de este repo).
export default route({
  GET: async (req) => {
    await requireMember(req);
    const rows = await query<{ data: Product }>(`select data from products order by position, slug`);
    return rows.map((r) => r.data);
  },
});
