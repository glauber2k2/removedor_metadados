"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { baixar, nomeFinal, type Item } from "@/lib/arquivos";
import { Icone } from "./Icone";

const APPS = [
  ["WhatsApp", "https://web.whatsapp.com/"],
  ["Telegram", "https://web.telegram.org/"],
  ["Instagram", "https://www.instagram.com/"],
  ["TikTok", "https://www.tiktok.com/upload"],
  ["LinkedIn", "https://www.linkedin.com/feed/"],
  ["Pinterest", "https://www.pinterest.com/"],
];

// A área de transferência só aceita PNG
async function comoPng(it: Item): Promise<Blob> {
  if (it.ext === "png") return it.blob;
  const img = new Image();
  img.src = it.url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext("2d")!.drawImage(img, 0, 0);
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error("png"))), "image/png"));
}

type Props = { item: Item; aoFechar: () => void; avisar: (t: string) => void; aviso: ReactNode };

/** Alternativa para navegadores sem o menu nativo de compartilhamento. */
export function Compartilhar({ item, aoFechar, avisar, aviso }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [feito, setFeito] = useState(false);
  const soBaixa = item.video || item.ext === "gif";

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    if (!feito) return;
    const t = setTimeout(() => setFeito(false), 2600);
    return () => clearTimeout(t);
  }, [feito]);

  async function agir() {
    if (soBaixa) {
      baixar(item.blob, nomeFinal(item));
      return setFeito(true);
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": comoPng(item) })]);
      setFeito(true);
    } catch {
      avisar("O navegador bloqueou a cópia. Clique com o botão direito na miniatura, ou segure o dedo nela, e escolha copiar.");
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="comp-titulo"
      onClose={aoFechar}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <header>
        <h2 id="comp-titulo">Compartilhar</h2>
        <button className="x" aria-label="Fechar" onClick={() => ref.current?.close()}>
          <Icone nome="fecha" />
        </button>
      </header>
      <div className="env">
        <div>
          {item.video ? (
            <video src={item.url} muted />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- blob local, sem otimização possível
            <img src={item.url} alt="Arquivo limpo" />
          )}
        </div>
        <div>
          <p>
            {item.video
              ? "Baixe o vídeo limpo e anexe na conversa ou no post."
              : soBaixa
                ? "Copiar leva só o primeiro quadro. Para manter a animação, baixe e anexe."
                : "Copie a imagem limpa e cole na conversa ou no post."}
          </p>
          <button className="bt p" onClick={agir}>
            <Icone nome={soBaixa ? "baixa" : "copia"} />
            <span>{soBaixa ? (feito ? "Baixado" : "Baixar arquivo") : feito ? "Copiada" : "Copiar imagem"}</span>
          </button>
        </div>
      </div>
      <div className="apps">
        <p>Abra a conversa ou a rede</p>
        {APPS.map(([nome, url]) => (
          <a key={nome} className="bt" href={url} target="_blank" rel="noopener">
            {nome}
          </a>
        ))}
      </div>
      {aviso}
    </dialog>
  );
}
