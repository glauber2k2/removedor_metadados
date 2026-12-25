"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icone } from "./Icone";

const REDES = [
  ["Instagram", "Lê", "Não lê"],
  ["TikTok", "Não lê", "Lê"],
  ["LinkedIn", "Não lê", "Lê"],
  ["Pinterest", "Lê", "Lê em parte"],
];

const TOPICOS: [string, ReactNode][] = [
  [
    "O que sai do arquivo",
    <p key="p">
      Credencial C2PA, etiqueta IPTC de IA, prompt, programa, autor, localização, data e aparelho. Ficam só o perfil de
      cor e a rotação, para a foto não mudar de aparência. A imagem é copiada sem recompressão, e a cópia é lida de novo
      para conferir se sobrou algo.
    </p>,
  ],
  [
    "O que cada rede lê",
    <div key="d">
      <table>
        <thead>
          <tr>
            <th scope="col">Rede</th>
            <th scope="col">Etiqueta IPTC</th>
            <th scope="col">Credencial C2PA</th>
          </tr>
        </thead>
        <tbody>
          {REDES.map(([rede, ...sinais]) => (
            <tr key={rede}>
              <th scope="row">{rede}</th>
              {sinais.map((s, i) => (
                <td key={i} className={s === "Não lê" ? "" : "le"}>
                  {s}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Testes de março de 2026, segundo o{" "}
        <a href="https://iptc.org/news/ai-disclosure-on-social-media-a-work-in-progress/" target="_blank" rel="noopener">
          IPTC
        </a>
        ; no TikTok, também segundo a{" "}
        <a
          href="https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en"
          target="_blank"
          rel="noopener"
        >
          própria rede
        </a>
        . Pode mudar sem aviso.
      </p>
    </div>,
  ],
  [
    "O que a limpeza não remove",
    <p key="p">
      Marcas nos próprios pixels, como o SynthID do Google e logotipos visíveis. A rede também pode analisar o conteúdo
      por conta própria. E a limpeza não dispensa declarar conteúdo realista feito com IA onde a rede exige, como TikTok,
      Instagram e YouTube.
    </p>,
  ],
  [
    "HEIC e MOV do iPhone",
    <p key="p">
      Ainda não são aceitos. Em Ajustes, Câmera, Formatos, escolha Mais compatível para gravar em JPG, ou exporte o vídeo
      em MP4. O limite é de 300 MB por arquivo.
    </p>,
  ],
];

export function ComoFunciona({ aberto, aoFechar }: { aberto: number; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      id="info"
      ref={ref}
      aria-labelledby="info-titulo"
      onClose={aoFechar}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <header>
        <h2 id="info-titulo">Como funciona</h2>
        <button className="x" aria-label="Fechar" onClick={() => ref.current?.close()}>
          <Icone nome="fecha" />
        </button>
      </header>
      {TOPICOS.map(([titulo, conteudo], i) => (
        <details key={titulo} name="info" open={i === aberto}>
          <summary>
            {titulo}
            <Icone nome="mais" />
          </summary>
          {conteudo}
        </details>
      ))}
    </dialog>
  );
}
