import { ErroFormato, limpar, zip, type Grupo, type Resultado } from "./limpeza";

export const PREFIXO = "semselo_";
export const ACEITOS = "image/jpeg,image/png,image/webp,image/gif,video/mp4";
export const ORDEM: Grupo[] = ["ia", "local", "aparelho", "data", "autor", "outro"];
const LIMITE = 300 * 1024 * 1024;

export type Item = Omit<Resultado, "limpo"> & {
  id: string;
  blob: Blob;
  url: string;
  /** Tamanho do arquivo original, em bytes. */
  antes: number;
  /** Nome original, sem extensão. Volta a valer se o campo ficar vazio. */
  original: string;
  /** Parte editável do nome: o que vem depois de "semselo_". */
  nome: string;
  video: boolean;
  exemplo: boolean;
};

export const tamanho = (b: number) => {
  const n = (v: number, d: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });
  return b < 1024 ? `${b} B` : b < 1048576 ? `${n(b / 1024, 0)} KB` : `${n(b / 1048576, 1)} MB`;
};

export const nomeFinal = (it: Item, sufixo = "") => {
  const seguro = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return `${PREFIXO}${seguro(it.nome) || seguro(it.original) || "arquivo"}${sufixo}.${it.ext}`;
};

export async function prepararItem(f: File, exemplo: boolean): Promise<Item> {
  if (f.size > LIMITE) throw new Error("grande");
  const { limpo, ...r } = limpar(new Uint8Array(await f.arrayBuffer()));
  r.achados.sort((a, b) => ORDEM.indexOf(a.grupo) - ORDEM.indexOf(b.grupo));
  const blob = new Blob([limpo], { type: r.mime });
  const original = f.name.replace(/\.[^.]+$/, "") || "arquivo";
  const url = URL.createObjectURL(blob);
  return { ...r, id: url, blob, url, antes: f.size, original, nome: original, video: r.ext === "mp4", exemplo };
}

const NAO_ACEITOS: Record<string, string> = {
  heic: "HEIC ainda não é aceito. Exporte como JPG e tente de novo.",
  avif: "AVIF ainda não é aceito. Exporte como JPG ou PNG.",
  mov: "MOV ainda não é aceito. Exporte o vídeo como MP4.",
};

export function mensagemDeErro(e: unknown, nome: string) {
  if (e instanceof ErroFormato) return NAO_ACEITOS[e.tipo] ?? `${nome} não é um formato aceito. Use JPG, PNG, WebP, GIF ou MP4.`;
  if (e instanceof Error && e.message === "grande") return `${nome} passa de 300 MB.`;
  return `Não consegui ler ${nome}. O arquivo parece corrompido.`;
}

export function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function baixarTodos(itens: Item[]) {
  const usados = new Set<string>();
  const lista = await Promise.all(
    itens
      .map((it) => {
        let nome = nomeFinal(it);
        for (let k = 2; usados.has(nome.toLowerCase()); k++) nome = nomeFinal(it, `-${k}`);
        usados.add(nome.toLowerCase());
        return { it, nome };
      })
      .map(async ({ it, nome }) => ({ nome, dados: new Uint8Array(await it.blob.arrayBuffer()) })),
  );
  baixar(new Blob([zip(lista)], { type: "application/zip" }), `${PREFIXO}arquivos.zip`);
}
