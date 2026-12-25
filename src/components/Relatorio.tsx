"use client";

import { useEffect, useState } from "react";
import { baixar, nomeFinal, PREFIXO, tamanho, type Item } from "@/lib/arquivos";
import { Icone } from "./Icone";

type Props = {
  item: Item;
  /** Conta os itens saindo um a um, junto com a leitura na prévia. */
  animar: boolean;
  aoRenomear: (nome: string) => void;
  aoCompartilhar: () => void;
  aoExplicar: () => void;
};

export function Relatorio({ item, animar, aoRenomear, aoCompartilhar, aoExplicar }: Props) {
  const n = item.achados.length;
  const [saiu, setSaiu] = useState(animar ? 0 : n);
  const [pronto, setPronto] = useState(!animar || !n);
  const [baixado, setBaixado] = useState(false);

  useEffect(() => {
    if (!animar || !n) return;
    const t = item.achados.map((_, i) => setTimeout(() => setSaiu(i + 1), 600 + ((i + 1) * 1100) / n));
    t.push(setTimeout(() => setPronto(true), 1850));
    return () => t.forEach(clearTimeout);
  }, [animar, n, item.achados]);

  useEffect(() => {
    if (!baixado) return;
    const t = setTimeout(() => setBaixado(false), 2600);
    return () => clearTimeout(t);
  }, [baixado]);

  const antes = tamanho(item.antes);
  const depois = tamanho(item.blob.size);
  const frase = !n
    ? "nada para remover"
    : !pronto
      ? n === 1
        ? "metadado encontrado"
        : "metadados encontrados"
      : item.sobrou
        ? "blocos ainda presentes na cópia"
        : "metadados na cópia";

  return (
    <div className="rel">
      <div className="placar">
        <strong>{pronto ? item.sobrou : n - saiu}</strong>
        <div>
          <b>{frase}</b>
          <small>
            {item.rotulo}, {item.antes > item.blob.size && antes !== depois ? `${antes} para ${depois}` : depois}
            {item.exemplo && ". Exemplo com dados fictícios"}
          </small>
        </div>
      </div>
      <div className="par">
        <button
          className="bt p"
          onClick={() => {
            baixar(item.blob, nomeFinal(item));
            setBaixado(true);
          }}
        >
          <Icone nome={baixado ? "certo" : "baixa"} />
          <span>{baixado ? "Baixado" : "Baixar"}</span>
        </button>
        <button className="bt" onClick={aoCompartilhar}>
          <Icone nome="envia" />
          Compartilhar
        </button>
      </div>
      <div className="nome">
        <label htmlFor="nome">Nome do arquivo</label>
        <div>
          <span id="nome-prefixo">{PREFIXO}</span>
          <input
            id="nome"
            aria-describedby="nome-prefixo"
            autoComplete="off"
            spellCheck={false}
            maxLength={120}
            value={item.nome}
            onChange={(e) => aoRenomear(e.target.value)}
          />
          <span>.{item.ext}</span>
        </div>
      </div>
      {n ? (
        <details className="saiu">
          <summary>
            Detalhes da limpeza
            <Icone nome="mais" />
          </summary>
          <ul className="achados" tabIndex={0} aria-label="Metadados encontrados">
            {item.achados.map((a, i) => (
              <li key={a.nome + a.valor} className={i < saiu ? "foi" : ""}>
                <Icone nome={a.grupo} />
                <b>{a.nome}</b>
                <span className="mono">{a.valor || "presente"}</span>
                <em>{i < saiu ? "Removido" : "Achado"}</em>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="vazio">
          Este arquivo já não tinha metadados. Se a rede marcar mesmo assim,{" "}
          <button className="liga" onClick={aoExplicar}>
            o motivo é outro
          </button>
          .
        </p>
      )}
      <div className="voz" role="status">
        {pronto && (n ? `Arquivo limpo. ${n} metadados removidos.` : "O arquivo já estava limpo.")}
      </div>
    </div>
  );
}
