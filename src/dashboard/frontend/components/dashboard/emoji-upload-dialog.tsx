"use client";

import { ImageUp, Loader2, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage } from "@/lib/api";
import type { AppEmoji } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX = 256 * 1024;
const ACCEPT = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const NAME_RE = /^[a-zA-Z0-9_]{2,32}$/;

const toName = (file: string) =>
  file
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);

export function EmojiUploadDialog({ onCreated }: { onCreated: (e: AppEmoji) => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pickFile(f: File | undefined) {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return toast.error("Use PNG, JPG, GIF ou WEBP.");
    if (f.size > MAX) return toast.error("O arquivo passa de 256 KB.");
    setFile(f);
    if (!name) setName(toName(f.name));
  }

  function reset() {
    setFile(null);
    setName("");
  }

  const nameValid = NAME_RE.test(name);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !nameValid) return;
    setSending(true);
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("file", file);
      const res = await api<{ emoji: AppEmoji }>("/api/admin/emojis", { method: "POST", form });
      toast.success(`Emoji :${name}: adicionado!`);
      onCreated(res.emoji);
      reset();
      setOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> Adicionar emoji
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Adicionar emoji</DialogTitle>
            <DialogDescription>
              Vai para os emojis da aplicação e fica disponível na hora no cache do bot.
            </DialogDescription>
          </DialogHeader>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pickFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground transition-colors hover:border-primary/50",
              drag && "border-primary bg-neon-subtle"
            )}
          >
            {preview ? (
              <img src={preview} alt="Prévia" className="size-20 object-contain" />
            ) : (
              <>
                <ImageUp className="size-7 text-primary" />
                Clique ou arraste uma imagem
                <span className="text-xs">PNG, JPG, GIF ou WEBP · até 256 KB</span>
              </>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(",")}
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />

          <div className="grid gap-2">
            <Label htmlFor="emoji-name">Nome</Label>
            <Input
              id="emoji-name"
              value={name}
              onChange={(e) => setName(e.target.value.replace(/\s/g, "_"))}
              placeholder="ex.: vitoria"
              maxLength={32}
              aria-invalid={!!name && !nameValid}
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Letras, números e _ (2 a 32). No código: <code className="text-primary">getEmoji(&quot;{name || "nome"}&quot;)</code>
            </p>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={!file || !nameValid || sending}>
              {sending && <Loader2 className="animate-spin" />} Enviar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
