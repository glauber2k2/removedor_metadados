"use client";

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { ACEITOS, baixarTodos, mensagemDeErro, nomeFinal, ORDEM, prepararItem, type Item } from "@/lib/arquivos";
import { exemplo as gravarExemplo, type Grupo } from "@/lib/limpeza";
import { Arte } from "./Arte";
import { ComoFunciona } from "./ComoFunciona";
import { Compartilhar } from "./Compartilhar";
import { Icone } from "./Icone";
import { Relatorio } from "./Relatorio";

type Etiqueta = [Grupo, string];
const INICIO: Etiqueta[] = [
  ["ia", "Feito com IA"],
  ["outro", "Prompt de geração"],
  ["autor", "Credencial C2PA"],
  ["local", "Localização"],
];
const GRUPOS: Record<Grupo, string> = {
  ia: "Selo de IA",
  local: "Localização",
  aparelho: "Aparelho",
  data: "Data e hora",
  autor: "Autoria",
  outro: "Dados extras",
};
// Posição de cada etiqueta sobre a prévia. --y também define quando a leitura a derruba.
const LUGARES = [
  { left: "7%", "--y": 0.1, "--r": "-3deg" },
  { right: "6%", "--y": 0.3, "--r": "2deg" },
  { left: "5%", "--y": 0.5, "--r": "2deg" },
  { right: "8%", "--y": 0.68, "--r": "-3deg" },
];

function Etiquetas({ lista }: { lista: Etiqueta[] }) {
  return lista.slice(0, LUGARES.length).map(([icone, texto], i) => (
    <span key={texto} className="selo" style={{ ...LUGARES[i], top: `${LUGARES[i]["--y"] * 100}%` } as CSSProperties}>
      <Icone nome={icone} />
      {texto}
    </span>
  ));
}

export function Ferramenta() {
  const [itens, setItens] = useState<Item[]>([]);
  const [idAtual, setIdAtual] = useState<string | null>(null);
  const [animado, setAnimado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [arrasta, setArrasta] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string } | null>(null);
  const [topico, setTopico] = useState<number | null>(null);
  const [enviando, setEnviando] = useState<Item | null>(null);

  const entrada = useRef<HTMLInputElement>(null);
  const arte = useRef<SVGSVGElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const escolher = useRef<HTMLButtonElement>(null);

  const atual = itens.find((i) => i.id === idAtual);
  const animar = !!atual && animado === atual.id;
  const avisar = (texto: string) => setAviso({ texto });

  async function receber(arquivos: File[], exemplo = false) {
    if (ocupado || !arquivos.length) return;
    setOcupado(true);
    const novos: Item[] = [];
    const erros: string[] = [];
    for (const f of arquivos) {
      try {
        novos.push(await prepararItem(f, exemplo));
      } catch (e) {
        erros.push(mensagemDeErro(e, f.name));
      }
    }
    setOcupado(false);
    if (entrada.current) entrada.current.value = "";
    if (erros.length) avisar(erros[0] + (erros.length > 1 ? ` E mais ${erros.length - 1} arquivo(s) com problema.` : ""));
    if (!novos.length) return;
    setItens((l) => [...l, ...novos]);
    setIdAtual(novos[0].id);
    setAnimado(matchMedia("(prefers-reduced-motion:reduce)").matches ? null : novos[0].id);
  }

  async function verExemplo() {
    try {
      const svg = arte.current!.cloneNode(true) as SVGSVGElement;
      svg.setAttribute("width", "1600");
      svg.setAttribute("height", "1000");
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 1600;
      c.height = 1000;
      c.getContext("2d")!.drawImage(img, 0, 0, 1600, 1000);
      const jpg = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
      const dados = gravarExemplo(new Uint8Array(await jpg!.arrayBuffer()));
      await receber([new File([dados], "duna.jpg")], true);
    } catch {
      avisar("Não consegui montar o exemplo neste navegador. Tente com um arquivo seu.");
    }
  }

  function recomecar() {
    itens.forEach((i) => URL.revokeObjectURL(i.url));
    setItens([]);
    setIdAtual(null);
    setAnimado(null);
    requestAnimationFrame(() => escolher.current?.focus({ preventScroll: true }));
  }

  async function compartilhar(it: Item) {
    const f = new File([it.blob], nomeFinal(it), { type: it.mime });
    if (navigator.canShare?.({ files: [f] })) {
      try {
        return await navigator.share({ files: [f] });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    setEnviando(it);
  }

  async function todos() {
    setOcupado(true);
    try {
      await baixarTodos(itens);
    } catch {
      avisar("Não consegui juntar os arquivos. Baixe um de cada vez.");
    }
    setOcupado(false);
  }

  // Soltar e colar funcionam em qualquer ponto da página
  const aoReceber = useEffectEvent(receber);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const sobre = (e: DragEvent) => {
      e.preventDefault();
      setArrasta(true);
      clearTimeout(t);
      t = setTimeout(() => setArrasta(false), 180);
    };
    const solta = (e: DragEvent) => {
      e.preventDefault();
      setArrasta(false);
      aoReceber([...(e.dataTransfer?.files ?? [])]);
    };
    const cola = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files.length) return;
      e.preventDefault();
      aoReceber([...e.clipboardData.files]);
    };
    addEventListener("dragover", sobre);
    addEventListener("drop", solta);
    addEventListener("paste", cola);
    return () => {
      clearTimeout(t);
      removeEventListener("dragover", sobre);
      removeEventListener("drop", solta);
      removeEventListener("paste", cola);
    };
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6500);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (animado) titulo.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [animado]);

  const caixaAviso = aviso && (
    <div className="aviso" role="alert">
      {aviso.texto}
    </div>
  );
  const abrirSeletor = () => entrada.current?.click();

  return (
    <>
      <main className={`hero band${arrasta ? " arrasta" : ""}`} id="topo">
        <nav aria-label="Principal">
          <a className="marca" href="#topo">
            <svg viewBox="0 0 30 30" aria-hidden="true">
              <path d="M3 3h24v14L17 27H3z" fill="#fff" />
              <path d="M27 17H17v10z" fill="#ff5a47" />
              <path d="M8.500 13.500l4 4 7.500-8" fill="none" stroke="#1740ff" strokeWidth="3" />
            </svg>
            Semselo
          </a>
          <button className="liga" onClick={() => setTopico(0)}>
            Como funciona
          </button>
        </nav>

        <div>
          <div className="intro">
            <h1 ref={titulo}>{atual ? "Cópia limpa" : "Tire o selo de IA antes de postar"}</h1>
            {atual && (
              <button className="bt" onClick={recomecar}>
                Começar de novo
              </button>
            )}
          </div>

          <div className="ferr">
            <div key={`palco-${atual?.id ?? "inicio"}`} className={`palco${!atual ? " inicio" : animar ? " lendo" : ""}`}>
              {!atual ? (
                <Arte ref={arte} />
              ) : atual.video ? (
                <video className="midia" src={atual.url} muted loop autoPlay playsInline />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- blob local, sem otimização possível
                <img className="midia" src={atual.url} alt="Prévia do arquivo limpo" />
              )}
              {!atual && <Etiquetas lista={INICIO} />}
              {animar && (
                <Etiquetas
                  lista={ORDEM.filter((g) => atual.achados.some((a) => a.grupo === g)).map((g) => [g, GRUPOS[g]])}
                />
              )}
              <div className="feixe" />
              <div className="canto" />
              <div className="ok" style={atual && !animar ? { opacity: 1 } : undefined}>
                <Icone nome="certo" />
                <span>{atual?.sobrou ? "Verifique os detalhes" : "Sem metadados"}</span>
              </div>
              <div className="solte">
                <Icone nome="baixa" />
                Solte para limpar
              </div>
            </div>

            {atual ? (
              <Relatorio
                key={`relatorio-${atual.id}`}
                item={atual}
                animar={animar}
                aoRenomear={(nome) => setItens((l) => l.map((i) => (i.id === atual.id ? { ...i, nome } : i)))}
                aoCompartilhar={() => compartilhar(atual)}
                aoExplicar={() => setTopico(2)}
              />
            ) : (
              <div className="entrada">
                <div
                  className="zona"
                  onClick={(e) => {
                    if (!ocupado && !(e.target as Element).closest(".liga")) abrirSeletor();
                  }}
                >
                  <Icone nome="envia" />
                  <b>
                    Solte<span className="toque"> ou cole</span> a imagem ou o vídeo
                  </b>
                  <button className="bt p" ref={escolher} disabled={ocupado}>
                    Escolher arquivos
                  </button>
                  <p>JPG, PNG, WebP, GIF e MP4</p>
                  <button className="liga" onClick={verExemplo} disabled={ocupado}>
                    Ver um exemplo
                  </button>
                </div>
              </div>
            )}

            {atual && (
              <div className="fila">
                <div className="minis" role="group" aria-label="Arquivos limpos">
                  {itens.map((x, i) => (
                    <button
                      key={x.id}
                      aria-pressed={x === atual}
                      aria-label={`Arquivo ${i + 1}: ${x.nome}`}
                      onClick={() => {
                        setAnimado(null);
                        setIdAtual(x.id);
                      }}
                    >
                      {x.video ? (
                        <Icone nome="video" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- blob local, sem otimização possível
                        <img alt="" src={x.url} />
                      )}
                    </button>
                  ))}
                </div>
                {itens.length < 2 && <p className="dica">Adicione mais arquivos para limpar e baixar tudo de uma vez.</p>}
                <div className="fim">
                  <button className="bt" onClick={abrirSeletor} disabled={ocupado}>
                    <Icone nome="mais" />
                    Adicionar
                  </button>
                  {itens.length > 1 && (
                    <button className="bt" onClick={todos} disabled={ocupado}>
                      <Icone nome="baixa" />
                      Baixar todos (.zip)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="nota">
          <span>
            <Icone nome="tranca" />O arquivo não sai do seu aparelho
          </span>
          <button className="liga" onClick={() => setTopico(2)}>
            O que a limpeza não remove
          </button>
        </div>
        <input
          ref={entrada}
          type="file"
          multiple
          hidden
          accept={ACEITOS}
          onChange={(e) => receber([...(e.target.files ?? [])])}
        />
      </main>

      {topico !== null && <ComoFunciona aberto={topico} aoFechar={() => setTopico(null)} />}
      {enviando && (
        <Compartilhar item={enviando} aoFechar={() => setEnviando(null)} avisar={avisar} aviso={caixaAviso} />
      )}
      {!enviando && caixaAviso}
    </>
  );
}
