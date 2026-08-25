"use client";

import React, { useState, useRef, DragEvent, useEffect } from "react";
import { Image as ImageIcon, ShieldCheck, Download, Trash2, Loader2, ArrowRight, Sparkles } from "lucide-react";
import piexif from "piexifjs";

function dataURItoBlob(dataURI: string) {
  const byteString = atob(dataURI.split(",")[1]);
  const mimeString = dataURI.split(",")[0].split(":")[1].split(";")[0];
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mimeString });
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cleanedUrl, setCleanedUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [originalSize, setOriginalSize] = useState(0);
  const [cleanedSize, setCleanedSize] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = fileInputRef.current;
    if (!input) return;

    const handleChange = (e: Event) => {
      try {
        const target = e.target as HTMLInputElement;
        if (target.files && target.files.length > 0) {
          const selected = target.files[0];
          processFile(selected);
        }
      } catch (err) {
        alert("Erro no evento nativo: " + (err as Error).message);
      }
    };

    input.addEventListener("change", handleChange);
    return () => input.removeEventListener("change", handleChange);
  }, []);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const processFile = (selectedFile: File) => {
    try {
      if (selectedFile.type && !selectedFile.type.startsWith("image/")) {
        alert(`Formato não suportado: ${selectedFile.type}. Utilize JPEG, PNG ou WEBP.`);
        return;
      }
      if (selectedFile.name.toLowerCase().endsWith(".heic") || selectedFile.type === "image/heic") {
        alert("O formato HEIC não é totalmente suportado. Por favor, converta para JPEG antes do processamento.");
        return;
      }

      setFile(selectedFile);
      setOriginalSize(selectedFile.size);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setCleanedUrl(null);
      setCleanedSize(0);
      setIsProcessing(true);
    } catch (err) {
      alert("Erro ao instanciar arquivo: " + (err as Error).message);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;

      setTimeout(() => {
        if (selectedFile.type === "image/jpeg" || selectedFile.type === "image/jpg" || selectedFile.name.toLowerCase().endsWith(".jpg")) {
          try {
            const newDataUrl = piexif.remove(dataUrl);
            const blob = dataURItoBlob(newDataUrl);
            setCleanedUrl(URL.createObjectURL(blob));
            setCleanedSize(blob.size);
            setIsProcessing(false);
          } catch (err) {
            console.warn("Piexif falhou. Utilizando canvas render.", err);
            processWithCanvas(selectedFile, dataUrl);
          }
        } else {
          processWithCanvas(selectedFile, dataUrl);
        }
      }, 500);
    };
    reader.onerror = () => {
      alert("Erro de leitura do FileReader.");
      setIsProcessing(false);
    };
    reader.readAsDataURL(selectedFile);
  };

  const processWithCanvas = (selectedFile: File, dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
        }
        canvas.toBlob(
          (blob) => {
            if (blob) {
              setCleanedUrl(URL.createObjectURL(blob));
              setCleanedSize(blob.size);
            } else {
              alert("Geração do blob falhou.");
            }
            setIsProcessing(false);
          },
          selectedFile.type || "image/jpeg",
          1.0
        );
      } catch (err) {
        alert("Overload de memória na renderização do canvas.");
        setIsProcessing(false);
      }
    };
    img.onerror = () => {
      alert("Header MIME inválido para interpretação do DOM.");
      setIsProcessing(false);
    };
    img.src = dataUrl;
  };

  const resetAll = () => {
    setFile(null);
    setPreviewUrl(null);
    setCleanedUrl(null);
    setOriginalSize(0);
    setCleanedSize(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const downloadImage = async () => {
    if (!cleanedUrl || !file) return;

    try {
      const ext = file.name.split(".").pop();
      const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf("."));
      const finalName = `${nameWithoutExt}_sanitized.${ext}`;

      if (navigator.share && navigator.canShare) {
        try {
          const response = await fetch(cleanedUrl);
          const blob = await response.blob();
          const newFile = new File([blob], finalName, { type: blob.type });

          if (navigator.canShare({ files: [newFile] })) {
            await navigator.share({
              files: [newFile],
              title: "Mídia Sanitizada",
              text: "Arquivo isento de metadados restritivos.",
            });
            return;
          }
        } catch (err) {
          console.warn("Share API rejeitada", err);
        }
      }

      const a = document.createElement("a");
      a.href = cleanedUrl;
      a.download = finalName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      const isHttp = window.location.protocol === 'http:' && window.location.hostname !== 'localhost';

      if (isMobile && isHttp) {
        setTimeout(() => {
          alert("Em ambiente local, segure o clique sobre a imagem sanitizada para efetuar o download manualmente.");
        }, 300);
      }
    } catch (error) {
      alert("I/O bloqueado pelo navegador. Realize o salvamento manual segurando a imagem.");
      console.error(error);
    }
  };

  return (
    <div className="flex flex-col md:h-screen w-full bg-[#f4f4f0] text-[#1a1a1a] font-mono selection:bg-[#333] selection:text-[#f4f4f0] overflow-hidden">

      {/* Container Principal */}
      <div className="flex flex-col flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 md:p-8 h-full">

        {/* Header Retrô/Técnico */}
        <header className="flex flex-col md:flex-row items-start md:items-end justify-between border-b-2 border-[#1a1a1a] pb-4 mb-6 shrink-0">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tighter uppercase flex items-center gap-3">
              <ShieldCheck className="w-8 h-8" strokeWidth={2} />
              REMOVEDOR DE METADADOS
            </h1>
            <p className="text-[#555] text-sm mt-2 max-w-md leading-relaxed">
              Ferramenta offline de sanitização de arquivos. Remove metadados, traços EXIF e assinaturas de I.A.
            </p>
          </div>
          <div className="mt-4 md:mt-0 px-3 py-1 bg-[#1a1a1a] text-[#f4f4f0] text-xs uppercase tracking-widest font-bold">
            v1.0.4 // FERRAMENTA MIDIANITA
          </div>
        </header>

        {/* Workspace Area */}
        <main className="flex-1 flex flex-col justify-center min-h-0">
          <div className="w-full h-full flex flex-col md:flex-row gap-6">

            {/* Esquerda: Dropzone ou Info */}
            <div className={`w-full ${file ? 'md:w-1/3' : 'md:w-full'} flex flex-col transition-all duration-500 min-h-0`}>
              {!file ? (
                <div
                  className={`flex-1 min-h-[300px] border-2 border-dashed flex flex-col items-center justify-center p-8 cursor-pointer transition-colors duration-200 ${isDragging
                    ? "border-[#1a1a1a] bg-[#1a1a1a]/5"
                    : "border-[#1a1a1a]/30 hover:border-[#1a1a1a] hover:bg-[#1a1a1a]/5"
                    } relative`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <input
                    type="file"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    accept="image/jpeg, image/png, image/webp, image/*"
                    ref={fileInputRef}
                  />
                  <ImageIcon className="w-12 h-12 mb-4 text-[#1a1a1a] opacity-80" strokeWidth={1.5} />
                  <span className="text-lg font-bold uppercase tracking-wide">Importar Mídia</span>
                  <span className="text-[#555] text-xs mt-2 max-w-xs text-center">
                    Arraste um arquivo ou clique para mapear o diretório. Formatos: JPEG, PNG, WEBP.
                  </span>
                </div>
              ) : (
                <div className="flex-1 flex flex-col border-2 border-[#1a1a1a] p-5 bg-white shadow-[4px_4px_0_0_#1a1a1a] min-h-0 overflow-y-auto">
                  <div className="flex items-center justify-between mb-4 border-b-2 border-[#1a1a1a] pb-2">
                    <span className="font-bold uppercase tracking-wider text-sm">Status de Mídia</span>
                    <Sparkles className="w-4 h-4" />
                  </div>

                  <div className="space-y-4 text-sm">
                    <div>
                      <p className="text-[#777] uppercase text-[10px] tracking-widest mb-1">Tamanho Original</p>
                      <p className="font-bold text-lg">{formatBytes(originalSize)}</p>
                    </div>
                    <div>
                      <p className="text-[#777] uppercase text-[10px] tracking-widest mb-1">Tamanho Sanitizado</p>
                      <p className="font-bold text-lg text-[#2563eb]">
                        {isProcessing ? "Calculando..." : formatBytes(cleanedSize)}
                      </p>
                    </div>
                    {cleanedSize > 0 && (
                      <div>
                        <p className="text-[#777] uppercase text-[10px] tracking-widest mb-1">Delta</p>
                        <p className="font-bold text-[#16a34a]">-{formatBytes(originalSize - cleanedSize)}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-auto pt-6 flex flex-col gap-3">
                    <button
                      onClick={downloadImage}
                      disabled={isProcessing || !cleanedUrl}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#1a1a1a] text-white font-bold uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#333] transition-colors border-2 border-[#1a1a1a]"
                    >
                      <Download className="w-4 h-4" />
                      Exportar
                    </button>
                    <button
                      onClick={resetAll}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white text-[#1a1a1a] font-bold uppercase tracking-wide hover:bg-[#f4f4f0] transition-colors border-2 border-[#1a1a1a]"
                    >
                      <Trash2 className="w-4 h-4" />
                      Descartar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Direita: Preview Area */}
            {file && previewUrl && (
              <div className="w-full md:w-2/3 flex flex-col md:flex-row gap-6 min-h-0">
                {/* Imagem Antes */}
                <div className="flex-1 flex flex-col min-h-0">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#777] mb-2">RAW_DATA</span>
                  <div className="flex-1 relative border-2 border-[#1a1a1a] bg-white p-2 flex items-center justify-center min-h-[200px] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl} alt="Original" className="max-w-full max-h-full object-contain grayscale-[20%]" />
                  </div>
                </div>

                {/* Seta (Oculta no mobile se ficar muito apertado, mas vamos deixar como ícone) */}
                <div className="hidden md:flex flex-col items-center justify-center shrink-0">
                  <ArrowRight className="w-6 h-6 text-[#1a1a1a]" />
                </div>

                {/* Imagem Depois */}
                <div className="flex-1 flex flex-col min-h-0">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#2563eb] mb-2">SANITIZED_DATA</span>
                  <div className="flex-1 relative border-2 border-[#2563eb] bg-white p-2 flex items-center justify-center min-h-[200px] shadow-[4px_4px_0_0_#2563eb] overflow-hidden">
                    {isProcessing ? (
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="w-8 h-8 text-[#2563eb] animate-spin" />
                        <span className="text-xs uppercase tracking-widest text-[#2563eb] font-bold">Processando</span>
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cleanedUrl!} alt="Sanitizada" className="max-w-full max-h-full object-contain" />
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        </main>

        {/* Footer Técnico */}
        <footer className="shrink-0 pt-6 mt-6 border-t-2 border-[#1a1a1a]/20 flex flex-col sm:flex-row items-center justify-between text-xs text-[#777] uppercase tracking-wider font-bold">
          <span>Jesus te ama!</span>
          <a
            href="https://instagram.com/idemidianita"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 sm:mt-0 text-[#1a1a1a] hover:text-[#2563eb] transition-colors"
          >
            Developed by @idemidianita
          </a>
        </footer>

      </div>
    </div>
  );
}
