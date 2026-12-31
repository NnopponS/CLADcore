import { useFile } from '../vault';

export function Picture({ path, alt }: { path: string; alt: string }) {
  const src = useFile(path);
  return src ? <img src={src} alt={alt} /> : null;
}
