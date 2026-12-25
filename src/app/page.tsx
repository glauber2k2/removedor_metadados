import { Ferramenta } from "@/components/Ferramenta";
import { Icone } from "@/components/Icone";

const PORTFOLIO = "https://glaubermonteiro.vercel.app/";

export default function Home() {
  return (
    <>
      <Ferramenta />
      <footer className="band">
        <div>
          <p>Criado por</p>
          <a className="autor" href={PORTFOLIO} target="_blank" rel="noopener">
            devglauber
            <Icone nome="seta" />
          </a>
        </div>
        <a className="bt" href={PORTFOLIO} target="_blank" rel="noopener">
          Ver portfólio
        </a>
      </footer>
    </>
  );
}
