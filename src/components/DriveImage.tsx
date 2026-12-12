import { useEffect, useState } from "react";
import { useDrive } from "../drive";

/** Imagen privada de Drive (dentro de «ideas»), cargada a través del servidor. Clic: la abre en Drive. */
export default function DriveImage({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const drive = useDrive();
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    drive.image(id).then(
      (u) => {
        url = u;
        if (alive) setSrc(u);
        else if (u.startsWith("blob:")) URL.revokeObjectURL(u);
      },
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [id, drive]);

  if (failed) return null;
  return (
    <a className={`drive-image ${className ?? ""}`} href={`https://drive.google.com/file/d/${id}/view`} target="_blank" rel="noreferrer" title="Abrir en Drive">
      {src ? <img src={src} alt={alt} loading="lazy" /> : <span className="drive-image-loading" aria-label="Cargando imagen" />}
    </a>
  );
}
