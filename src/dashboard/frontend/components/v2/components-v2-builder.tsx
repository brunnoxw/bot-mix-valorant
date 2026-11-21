"use client"

import { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NumericInput } from "@/components/ui/numeric-input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Plus,
  Trash2,
  Type,
  Minus,
  SquareMousePointer,
  Code2,
  Eye,
  ImageIcon,
  Copy,
  ClipboardPaste,
  Info,
  Shuffle,
  ExternalLink,
  Smile,
  Columns2,
  Hash,
  Link2,
  Zap,
  LayoutGrid,
  Pencil,
  FileIcon,
  Search,
  Check,
  X,
  Sparkles,
  GripVertical,
  Box,
} from "lucide-react"
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { EmojiPicker } from "./emoji-picker"
import { PlaceholderChips } from "./text-composer"

const CT = {
  ACTION_ROW: 1,
  BUTTON: 2,
  STRING_SELECT: 3,
  SECTION: 9,
  TEXT_DISPLAY: 10,
  THUMBNAIL: 11,
  MEDIA_GALLERY: 12,
  FILE: 13,
  SEPARATOR: 14,
  CONTAINER: 17,
} as const

const BUTTON_STYLES: Record<number, { label: string; cls: string; icon: string }> = {
  1: { label: "Blurple", cls: "bg-[#5865F2] hover:bg-[#4752c4] text-white", icon: "B" },
  2: { label: "Cinza", cls: "bg-[#4e5058] hover:bg-[#6d6f78] text-white", icon: "C" },
  3: { label: "Verde", cls: "bg-[#248046] hover:bg-[#1a6334] text-white", icon: "V" },
  4: { label: "Vermelho", cls: "bg-[#da373c] hover:bg-[#a12d31] text-white", icon: "X" },
  5: { label: "Link", cls: "bg-[#4e5058] hover:bg-[#6d6f78] text-white", icon: "L" },
}

const BUTTON_STYLES_DISABLED: Record<number, string> = {
  1: "bg-[#5865F2]/40 text-white/50",
  2: "bg-[#4e5058]/40 text-white/50",
  3: "bg-[#248046]/40 text-white/50",
  4: "bg-[#da373c]/40 text-white/50",
  5: "bg-[#4e5058]/40 text-white/50",
}

export type SysBtn = { custom_id: string; label: string; style: number; description: string }
export type SysSelect = { custom_id: string; label: string; placeholder: string }
type SysCtx = { buttons: SysBtn[]; selects: SysSelect[]; mixMode: boolean; imageUrl: string | null; emojis: any[] }
const SystemContext = createContext<SysCtx>({ buttons: [], selects: [], mixMode: false, imageUrl: null, emojis: [] })
const useSys = () => useContext(SystemContext)

let MIX_DEFAULT_BTN: string | null = null
function generateButtonId(): string {
  return MIX_DEFAULT_BTN ?? generateCustomId()
}

const COMPONENT_TYPES = [
  { type: CT.TEXT_DISPLAY, label: "Texto", description: "Bloco de texto com markdown", icon: Type, color: "text-emerald-400" },
  { type: CT.SEPARATOR, label: "Separador", description: "Linha divisoria ou espacamento", icon: Minus, color: "text-zinc-400" },
  { type: CT.SECTION, label: "Secao", description: "Texto com thumbnail ou botao lateral", icon: Columns2, color: "text-violet-400" },
  { type: CT.ACTION_ROW, label: "Botoes", description: "Linha de botoes interativos", icon: SquareMousePointer, color: "text-blue-400" },
  { type: CT.MEDIA_GALLERY, label: "Galeria", description: "Galeria de imagens", icon: LayoutGrid, color: "text-amber-400" },
]

function generateCustomId(): string {
  const chars = "0123456789abcdef"
  let id = ""
  for (let i = 0; i < 32; i++) id += chars[Math.floor(Math.random() * chars.length)]
  return id
}

function generateSelectValue(): string {
  return `val_${generateCustomId().slice(0, 12)}`
}

function getButtonColor(style: number, disabled?: boolean): string {
  if (disabled) return BUTTON_STYLES_DISABLED[style] || BUTTON_STYLES_DISABLED[2]
  return BUTTON_STYLES[style]?.cls || BUTTON_STYLES[2].cls
}

interface ComponentsV2BuilderProps {
  value: any[]
  onChange: (value: any[]) => void
  placeholders?: { key: string; description: string }[]
  availableEmojis?: { nome: string; id: string; formato: string; url?: string; animated?: boolean }[]
  hideSystemButtons?: boolean
  systemButtons?: SysBtn[]
  systemSelects?: SysSelect[]
  mixMode?: boolean
  imageUrl?: string | null
}

export default function ComponentsV2Builder({
  value,
  onChange,
  placeholders = [],
  availableEmojis = [],
  hideSystemButtons = false,
  systemButtons = [],
  systemSelects = [],
  mixMode = false,
  imageUrl = null,
}: ComponentsV2BuilderProps) {
  MIX_DEFAULT_BTN = mixMode ? (systemButtons[0]?.custom_id ?? null) : null
  const SYSTEM_BUTTONS = systemButtons
  const sysCtx = useMemo(
    () => ({ buttons: systemButtons, selects: systemSelects, mixMode, imageUrl, emojis: availableEmojis }),
    [systemButtons, systemSelects, mixMode, imageUrl, availableEmojis]
  )
  const [viewMode, setViewMode] = useState<"visual" | "json" | "preview">("visual")
  const [jsonText, setJsonText] = useState("")
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [isContainer, setIsContainer] = useState(() =>
    value.length === 1 && value[0]?.type === CT.CONTAINER && Array.isArray(value[0]?.components)
  )
  const [containerColor, setContainerColor] = useState<number | string | null>(() =>
    value.length === 1 && value[0]?.type === CT.CONTAINER ? (value[0]?.accent_color ?? null) : null
  )

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const innerComponents = useMemo(() => {
    if (value.length === 1 && value[0]?.type === CT.CONTAINER && Array.isArray(value[0]?.components)) {
      return value[0].components as any[]
    }
    return value
  }, [value])

  const emitChange = useCallback((newInner: any[]) => {
    if (isContainer) {
      onChange([{ type: CT.CONTAINER, accent_color: containerColor, spoiler: false, components: newInner }])
    } else {
      onChange(newInner)
    }
  }, [isContainer, containerColor, onChange])

  const toggleContainer = useCallback((enabled: boolean) => {
    setIsContainer(enabled)
    const current = innerComponents
    if (enabled) {
      onChange([{ type: CT.CONTAINER, accent_color: containerColor, spoiler: false, components: current }])
    } else {
      onChange([...current])
    }
  }, [innerComponents, containerColor, onChange])

  const updateContainerColor = useCallback((color: number | string | null) => {
    setContainerColor(color)
    if (isContainer) {
      onChange([{ type: CT.CONTAINER, accent_color: color, spoiler: false, components: innerComponents }])
    }
  }, [isContainer, innerComponents, onChange])

  const componentIds = useMemo(() => innerComponents.map((_: any, i: number) => `comp-${i}`), [innerComponents.length])

  const handleTopLevelDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = componentIds.indexOf(String(active.id))
    const newIndex = componentIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    emitChange(arrayMove([...innerComponents], oldIndex, newIndex))
  }, [innerComponents, emitChange, componentIds])

  const switchToJson = useCallback(() => {
    setJsonText(JSON.stringify(value, null, 2))
    setJsonError(null)
    setViewMode("json")
  }, [value])

  const applyJson = useCallback(() => {
    try {
      const parsed = JSON.parse(jsonText)
      if (Array.isArray(parsed)) {
        if (parsed.length > 0 && parsed[0]?.type === CT.CONTAINER && parsed[0]?.components) {
          setIsContainer(true)
          setContainerColor(parsed[0].accent_color ?? null)
        } else {
          setIsContainer(false)
        }
        onChange(parsed)
      } else if (parsed?.components && Array.isArray(parsed.components)) {
        setIsContainer(false)
        onChange(parsed.components)
      } else {
        setJsonError("Formato invalido. Esperado: array de componentes ou objeto com campo components.")
        return
      }
      setJsonError(null)
      setViewMode("visual")
    } catch (e: any) {
      setJsonError(`Erro de sintaxe JSON: ${e.message}`)
    }
  }, [jsonText, onChange])

  const importFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) {
        if (parsed[0]?.type === CT.CONTAINER && parsed[0]?.components) {
          setIsContainer(true)
          setContainerColor(parsed[0].accent_color ?? null)
        } else {
          setIsContainer(false)
        }
        onChange(parsed)
      } else if (parsed?.components) {
        setIsContainer(false)
        onChange(parsed.components)
      }
    } catch {  }
  }, [onChange])

  const exportToClipboard = useCallback(() => {
    navigator.clipboard.writeText(JSON.stringify(value, null, 2))
  }, [value])

  const exportAsContainer = useCallback(() => {
    if (isContainer) {
      navigator.clipboard.writeText(JSON.stringify(value, null, 2))
    } else {
      const container = [{
        type: CT.CONTAINER,
        accent_color: null,
        spoiler: false,
        components: value,
      }]
      navigator.clipboard.writeText(JSON.stringify(container, null, 2))
    }
  }, [value, isContainer])

  const addComponent = useCallback((type: number) => {
    let newComp: any
    switch (type) {
      case CT.TEXT_DISPLAY:
        newComp = { type: CT.TEXT_DISPLAY, content: "" }
        break
      case CT.SEPARATOR:
        newComp = { type: CT.SEPARATOR, divider: true, spacing: 1 }
        break
      case CT.SECTION:
        newComp = {
          type: CT.SECTION,
          components: [{ type: CT.TEXT_DISPLAY, content: "" }],
          accessory: { type: CT.THUMBNAIL, media: { url: "" } },
        }
        break
      case CT.ACTION_ROW:
        newComp = {
          type: CT.ACTION_ROW,
          components: [{ type: CT.BUTTON, style: 1, label: "Botao", custom_id: generateButtonId() }],
        }
        break
      case CT.MEDIA_GALLERY:
        newComp = {
          type: CT.MEDIA_GALLERY,
          items: [{ media: { url: "" }, description: null, spoiler: false }],
        }
        break
      case CT.FILE:
        newComp = { type: CT.FILE, file: { url: "attachment://arquivo.pdf" }, spoiler: false }
        break
      default:
        return
    }
    emitChange([...innerComponents, newComp])
  }, [innerComponents, emitChange])

  const addSystemButton = useCallback((sysBtn: SysBtn) => {
    const existingRowIdx = innerComponents.findIndex((c: any) =>
      c.type === CT.ACTION_ROW && c.components && c.components.length < 5 &&
      !c.components.some((x: any) => x.type === CT.STRING_SELECT)
    )
    if (existingRowIdx >= 0) {
      const updated = [...innerComponents]
      updated[existingRowIdx] = {
        ...updated[existingRowIdx],
        components: [
          ...updated[existingRowIdx].components,
          { type: CT.BUTTON, style: sysBtn.style, label: sysBtn.label, custom_id: sysBtn.custom_id },
        ],
      }
      emitChange(updated)
    } else {
      emitChange([
        ...innerComponents,
        {
          type: CT.ACTION_ROW,
          components: [{ type: CT.BUTTON, style: sysBtn.style, label: sysBtn.label, custom_id: sysBtn.custom_id }],
        },
      ])
    }
  }, [innerComponents, emitChange])

  const addSystemSelect = useCallback((sel: SysSelect) => {
    emitChange([...innerComponents, { type: CT.ACTION_ROW, components: [{ type: CT.STRING_SELECT, custom_id: sel.custom_id, placeholder: sel.placeholder }] }])
  }, [innerComponents, emitChange])

  const addSelectMenu = useCallback(() => {
    emitChange([...innerComponents, {
      type: CT.ACTION_ROW,
      components: [{
        type: CT.STRING_SELECT,
        custom_id: generateCustomId(),
        placeholder: "Selecione uma opcao...",
        min_values: 1,
        max_values: 1,
        options: [{ label: "Opcao 1", value: generateSelectValue(), description: null, emoji: null, default: false }],
      }],
    }])
  }, [innerComponents, emitChange])

  const removeComponent = useCallback((index: number) => {
    emitChange(innerComponents.filter((_: any, i: number) => i !== index))
  }, [innerComponents, emitChange])

  const duplicateComponent = useCallback((index: number) => {
    const clone = JSON.parse(JSON.stringify(innerComponents[index]))
    if (clone.type === CT.ACTION_ROW && clone.components) {
      clone.components = clone.components.map((c: any) => {
        if (c.type === CT.BUTTON && c.custom_id && !SYSTEM_BUTTONS.some((s) => s.custom_id === c.custom_id)) {
          return { ...c, custom_id: generateCustomId() }
        }
        if (c.type === CT.STRING_SELECT && c.custom_id) {
          return { ...c, custom_id: generateCustomId() }
        }
        return c
      })
    }
    const arr = [...innerComponents]
    arr.splice(index + 1, 0, clone)
    emitChange(arr)
  }, [innerComponents, emitChange])

  const updateComponent = useCallback((index: number, updated: any) => {
    const arr = [...innerComponents]
    arr[index] = updated
    emitChange(arr)
  }, [innerComponents, emitChange])

  return (
    <SystemContext.Provider value={sysCtx}>
    <TooltipProvider delayDuration={300}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/40">
          <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-0.5">
            {([
              { id: "visual" as const, label: "Editor", icon: Pencil },
              { id: "json" as const, label: "JSON", icon: Code2 },
              { id: "preview" as const, label: "Preview", icon: Eye },
            ]).filter((tab) => !(mixMode && tab.id === "preview")).map((tab) => (
              <button
                key={tab.id}
                onClick={() => tab.id === "json" ? switchToJson() : setViewMode(tab.id)}
                className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === tab.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"}`
                }
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5 sm:gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={exportToClipboard}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom"><p className="text-xs">Copiar JSON</p></TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={exportAsContainer}>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom"><p className="text-xs">Exportar (formato discord.builders)</p></TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={importFromClipboard}>
                  <ClipboardPaste className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom"><p className="text-xs">Importar do clipboard</p></TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => { setIsContainer(false); setContainerColor(null); onChange([]) }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom"><p className="text-xs">Limpar tudo</p></TooltipContent>
            </Tooltip>
          </div>
        </div>

        {viewMode === "visual" && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-1">
            <button
              onClick={() => toggleContainer(!isContainer)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all border ${isContainer
                  ? "bg-[#5865F2]/10 border-[#5865F2]/30 text-[#5865F2]"
                  : "bg-transparent border-border/30 text-muted-foreground hover:text-foreground hover:border-border/60"}`}
            >
              <Box className="w-3.5 h-3.5" />
              Container
            </button>
            {isContainer && (
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-muted-foreground">Cor:</label>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={typeof containerColor === "number" ? `#${containerColor.toString(16).padStart(6, "0")}` : "#000000"}
                    onChange={(e) => updateContainerColor(Number.parseInt(e.target.value.slice(1), 16))}
                    className="w-6 h-6 rounded cursor-pointer border border-border/40 bg-transparent p-0"
                  />
                  <button
                    onClick={() => updateContainerColor("{cor}")}
                    className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${containerColor === "{cor}" ? "border-primary/40 text-primary bg-primary/10" : "text-muted-foreground border-border/30 hover:border-border/60 hover:text-foreground"}`}
                    title="Usa a cor configurada no servidor"
                  >
                    Cor do servidor
                  </button>
                  {containerColor !== null && (
                    <button
                      onClick={() => updateContainerColor(null)}
                      className="text-[10px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded border border-border/30 hover:border-border/60 transition-colors"
                    >
                      Sem cor
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {placeholders.length > 0 && viewMode === "visual" && (
          <PlaceholdersBar placeholders={placeholders} availableEmojis={availableEmojis} />
        )}

        {viewMode === "visual" && (
          <div className="rounded-xl border border-border/30 bg-[#2b2d31]/60">
            <div className="p-2 sm:p-4 sm:pl-10 sm:pr-10 space-y-0.5 min-h-[120px]">
              {innerComponents.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <LayoutGrid className="w-10 h-10 text-muted-foreground/20 mb-3" />
                  <p className="text-sm text-muted-foreground/60">Nenhum componente</p>
                  <p className="text-xs text-muted-foreground/30 mt-1">Use o botao abaixo para adicionar</p>
                </div>
              )}

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleTopLevelDragEnd}>
                <SortableContext items={componentIds} strategy={verticalListSortingStrategy}>
                  {innerComponents.map((comp: any, index: number) => (
                    <SortableInlineComponent
                      key={componentIds[index]}
                      id={componentIds[index]}
                      comp={comp}
                      onUpdate={(u: any) => updateComponent(index, u)}
                      onRemove={() => removeComponent(index)}
                      onDuplicate={() => duplicateComponent(index)}
                      availableEmojis={availableEmojis}
                      hideSystemButtons={hideSystemButtons}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>

            <div className="border-t border-border/20 px-4 py-2">
              <AddComponentMenu
                onAdd={addComponent}
                onAddSystemButton={addSystemButton}
                onAddSelectMenu={addSelectMenu}
                onAddSystemSelect={addSystemSelect}
                hideSystemButtons={hideSystemButtons}
              />
            </div>
          </div>
        )}

        {viewMode === "json" && (
          <div className="space-y-3">
            <div className="relative rounded-lg overflow-hidden border border-border/40">
              <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e1e2e] border-b border-[#313244]">
                <span className="text-[10px] text-[#6c7086] font-mono">components.json</span>
                <span className="text-[10px] text-[#6c7086]">{innerComponents.length} componentes{isContainer ? " (container)" : ""}</span>
              </div>
              <Textarea
                value={jsonText}
                onChange={(e) => { setJsonText(e.target.value); setJsonError(null) }}
                className="font-mono text-xs min-h-[350px] bg-[#1e1e2e] text-[#cdd6f4] border-0 rounded-none resize-y focus-visible:ring-0"
                placeholder="Cole o JSON do discord.builders aqui..."
                spellCheck={false}
              />
            </div>
            {jsonError && (
              <div className="flex items-center gap-2 p-2 bg-destructive/10 border border-destructive/20 rounded-lg">
                <X className="w-4 h-4 text-destructive flex-shrink-0" />
                <p className="text-xs text-destructive">{jsonError}</p>
              </div>
            )}
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-muted-foreground">Compativel com discord.builders / formato Container ou array</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setViewMode("visual")}>Cancelar</Button>
                <Button size="sm" className="h-7 text-xs" onClick={applyJson}>
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Aplicar
                </Button>
              </div>
            </div>
          </div>
        )}

        {viewMode === "preview" && (
          <div className="space-y-3">
            <div className="bg-[#313338] rounded-xl overflow-hidden border border-[#3f4147]">
              <div className="flex items-center gap-2 px-4 py-2 bg-[#2b2d31] border-b border-[#3f4147]">
                <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div>
                  <span className="text-sm font-semibold text-white">Bot</span>
                  <Badge className="ml-1.5 text-[9px] bg-[#5865F2] text-white border-0 px-1 py-0 h-3.5 rounded">BOT</Badge>
                </div>
              </div>
              <div className="p-4">
                {isContainer ? (
                  <div
                    className="rounded-lg border border-[#3f4147] bg-[#2b2d31] overflow-hidden"
                    style={typeof containerColor === "number" ? { borderLeftWidth: 4, borderLeftColor: `#${containerColor.toString(16).padStart(6, "0")}` } : undefined}
                  >
                    <div className="p-3">
                      <DiscordPreview components={innerComponents} availableEmojis={availableEmojis} />
                    </div>
                  </div>
                ) : (
                  <DiscordPreview components={innerComponents} availableEmojis={availableEmojis} />
                )}
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground text-center">
              {"Preview aproximado \u2014 placeholders dinamicos nao sao resolvidos."}
            </p>
          </div>
        )}
      </div>
    </TooltipProvider>
    </SystemContext.Provider>
  )
}

function SortableInlineComponent({
  id, comp, onUpdate, onRemove, onDuplicate, availableEmojis, hideSystemButtons = false,
}: {
  id: string
  comp: any
  onUpdate: (u: any) => void
  onRemove: () => void
  onDuplicate: () => void
  availableEmojis: any[]
  hideSystemButtons?: boolean
}) {
  const { buttons: SYSTEM_BUTTONS } = useSys()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const isTextDisplay = comp.type === CT.TEXT_DISPLAY

  const handleSelectAccessory = useCallback((accessoryType: "thumbnail" | "button" | "link-button" | "system-button", systemBtnId?: string) => {
    if (accessoryType === "thumbnail") {
      onUpdate({
        type: CT.SECTION,
        components: [{ type: CT.TEXT_DISPLAY, content: comp.content || "" }],
        accessory: { type: CT.THUMBNAIL, media: { url: "" } },
      })
    } else if (accessoryType === "button") {
      onUpdate({
        type: CT.SECTION,
        components: [{ type: CT.TEXT_DISPLAY, content: comp.content || "" }],
        accessory: { type: CT.BUTTON, style: 1, label: "Botao", custom_id: generateButtonId() },
      })
    } else if (accessoryType === "link-button") {
      onUpdate({
        type: CT.SECTION,
        components: [{ type: CT.TEXT_DISPLAY, content: comp.content || "" }],
        accessory: { type: CT.BUTTON, style: 5, label: "Link", url: "" },
      })
    } else if (accessoryType === "system-button" && systemBtnId) {
      const sysBtn = SYSTEM_BUTTONS.find(s => s.custom_id === systemBtnId)
      if (sysBtn) {
        onUpdate({
          type: CT.SECTION,
          components: [{ type: CT.TEXT_DISPLAY, content: comp.content || "" }],
          accessory: { type: CT.BUTTON, style: sysBtn.style, label: sysBtn.label, custom_id: sysBtn.custom_id },
        })
      }
    }
  }, [comp, onUpdate])

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group/comp relative pl-6 py-1.5 rounded-md transition-colors hover:bg-white/[0.02] ${isDragging ? "opacity-50 z-50 bg-white/[0.04]" : ""}`
      }
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className="absolute left-0 top-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing p-0.5 rounded sm:opacity-0 sm:group-hover/comp:opacity-100 transition-opacity touch-none"
      >
        <GripVertical className="w-4 h-4 text-muted-foreground/30 hover:text-muted-foreground/60" />
      </div>

      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          {isTextDisplay && <InlineTextDisplay comp={comp} onUpdate={onUpdate} availableEmojis={availableEmojis} />}
          {comp.type === CT.SEPARATOR && <InlineSeparator comp={comp} onUpdate={onUpdate} />}
          {comp.type === CT.SECTION && <InlineSection comp={comp} onUpdate={onUpdate} availableEmojis={availableEmojis} />}
          {comp.type === CT.ACTION_ROW && <InlineActionRow comp={comp} onUpdate={onUpdate} availableEmojis={availableEmojis} />}
          {comp.type === CT.MEDIA_GALLERY && <InlineMediaGallery comp={comp} onUpdate={onUpdate} />}
          {comp.type === CT.FILE && <InlineFile comp={comp} onUpdate={onUpdate} />}
        </div>

        <div className="flex items-center gap-0.5 flex-shrink-0 pt-0.5">
          {isTextDisplay && (
            <SectionFrameButton onSelectAccessory={handleSelectAccessory} hideSystemButtons={hideSystemButtons} />
          )}
          <button
            onClick={onRemove}
            className="p-1 rounded text-[#b5bac1]/40 hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

function AutoResizeTextarea({ value, onChange, placeholder, className }: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = "auto"
      ref.current.style.height = `${ref.current.scrollHeight}px`
    }
  }, [value])

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
      rows={1}
    />
  )
}

function InlineTextDisplay({ comp, onUpdate, availableEmojis = [] }: { comp: any; onUpdate: (c: any) => void; availableEmojis?: any[] }) {
  const content = comp.content || ""
  const [editing, setEditing] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus()
      const len = textareaRef.current.value.length
      textareaRef.current.setSelectionRange(len, len)
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [editing])

  if (editing) {
    return (
      <textarea
        ref={textareaRef}
        value={content}
        onChange={(e) => {
          onUpdate({ ...comp, content: e.target.value })
          if (textareaRef.current) {
            textareaRef.current.style.height = "auto"
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
          }
        }}
        onBlur={() => setEditing(false)}
        placeholder="Texto com **markdown** Discord..."
        className="w-full min-h-[28px] text-sm bg-transparent border-0 outline-none resize-none text-foreground/80 placeholder:text-muted-foreground/25 leading-relaxed"
        rows={1}
      />
    )
  }

  if (!content) {
    return (
      <div
        onClick={() => setEditing(true)}
        className="min-h-[28px] text-sm text-muted-foreground/25 cursor-text py-0.5 leading-relaxed"
      >
        Texto com **markdown** Discord...
      </div>
    )
  }

  return (
    <div
      onClick={() => setEditing(true)}
      className="min-h-[28px] text-sm text-[#dbdee1] cursor-text py-0.5 leading-relaxed whitespace-pre-wrap"
    >
      <MarkdownText text={content} availableEmojis={availableEmojis} />
    </div>
  )
}

function SectionFrameButton({ onSelectAccessory, style: btnStyle, hideSystemButtons = false }: {
  onSelectAccessory: (type: "thumbnail" | "button" | "link-button" | "system-button", systemBtnId?: string) => void
  style?: React.CSSProperties
  hideSystemButtons?: boolean
}) {
  const { buttons: SYSTEM_BUTTONS } = useSys()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="relative flex-shrink-0 self-start" style={btnStyle}>
      <button
        onClick={() => setMenuOpen(!menuOpen)}
        className="w-8 h-8 flex items-center justify-center text-[#b5bac1]/60 hover:text-[#dbdee1] transition-all bg-transparent border-0 p-0"
        style={{ background: 'none' }}
      >
        <LayoutGrid className={`w-[1.25rem] h-[1.25rem] transition-transform duration-300 ${menuOpen ? "rotate-180" : "hover:rotate-180"}`} />
      </button>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 bg-[#111214] border border-[#2d2f33] rounded-lg shadow-xl py-1 min-w-[200px]">
            <button
              onClick={() => { onSelectAccessory("button"); setMenuOpen(false) }}
              className="flex items-center gap-2.5 w-full px-2.5 py-[5px] text-left hover:bg-[#4752c4] rounded-[3px] mx-[4px] transition-colors" style={{ width: 'calc(100% - 8px)' }}
            >
              <SquareMousePointer className="w-[18px] h-[18px] text-[#b5bac1]" />
              <span className="text-[13px] text-[#dbdee1]">Botao</span>
            </button>
            <button
              onClick={() => { onSelectAccessory("link-button"); setMenuOpen(false) }}
              className="flex items-center gap-2.5 w-full px-2.5 py-[5px] text-left hover:bg-[#4752c4] rounded-[3px] mx-[4px] transition-colors" style={{ width: 'calc(100% - 8px)' }}
            >
              <Link2 className="w-[18px] h-[18px] text-[#b5bac1]" />
              <span className="text-[13px] text-[#dbdee1]">Botao de link</span>
            </button>
            <button
              onClick={() => { onSelectAccessory("thumbnail"); setMenuOpen(false) }}
              className="flex items-center gap-2.5 w-full px-2.5 py-[5px] text-left hover:bg-[#4752c4] rounded-[3px] mx-[4px] transition-colors" style={{ width: 'calc(100% - 8px)' }}
            >
              <ImageIcon className="w-[18px] h-[18px] text-[#b5bac1]" />
              <span className="text-[13px] text-[#dbdee1]">Miniatura</span>
            </button>
            {!hideSystemButtons && (
              <>
                <div className="mx-2 my-1 border-t border-[#2d2f33]" />
                <div className="px-2.5 py-1">
                  <span className="text-[10px] uppercase tracking-wider text-yellow-500/60 font-medium flex items-center gap-1">
                    <Zap className="w-2.5 h-2.5" /> Sistema
                  </span>
                </div>
                {SYSTEM_BUTTONS.map((sysBtn) => (
                  <button
                    key={sysBtn.custom_id}
                    onClick={() => { onSelectAccessory("system-button", sysBtn.custom_id); setMenuOpen(false) }}
                    className="flex items-center gap-2.5 w-full px-2.5 py-[5px] text-left hover:bg-[#4752c4] rounded-[3px] mx-[4px] transition-colors" style={{ width: 'calc(100% - 8px)' }}
                  >
                    <Zap className="w-[18px] h-[18px] text-yellow-400" />
                    <div>
                      <span className="text-[13px] text-[#dbdee1] block leading-tight">{sysBtn.label}</span>
                      <span className="text-[10px] text-[#8b8d93] block leading-tight">{sysBtn.description}</span>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function InlineSeparator({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  return (
    <div className={`flex items-center gap-3 ${comp.spacing === 2 ? "py-4" : "py-1.5"}`}>
      {comp.divider !== false ? (
        <div className="flex-1 border-t border-[#6d6f78]" />
      ) : (
        <div className="flex-1" />
      )}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onUpdate({ ...comp, divider: comp.divider === false })}
          className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors border ${comp.divider !== false
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border/30 text-muted-foreground/50 hover:border-border/50 hover:text-muted-foreground"}`
          }
        >
          Linha
        </button>
        <button
          onClick={() => onUpdate({ ...comp, spacing: comp.spacing === 2 ? 1 : 2 })}
          className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors border ${comp.spacing === 2
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border/30 text-muted-foreground/50 hover:border-border/50 hover:text-muted-foreground"}`
          }
        >
          {comp.spacing === 2 ? "Grande" : "Pequeno"}
        </button>
      </div>
    </div>
  )
}

function InlineSection({ comp, onUpdate, availableEmojis }: { comp: any; onUpdate: (c: any) => void; availableEmojis: any[] }) {
  const { buttons: SYSTEM_BUTTONS } = useSys()
  const textItems: any[] = comp.components || []
  const accessoryType = comp.accessory?.type === CT.BUTTON ? "button" : "thumbnail"
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const textIds = useMemo(() => textItems.map((_: any, i: number) => `sec-txt-${i}`), [textItems.length])

  const updateText = (idx: number, content: string) => {
    const newTexts = [...textItems]
    newTexts[idx] = { type: CT.TEXT_DISPLAY, content }
    onUpdate({ ...comp, components: newTexts })
  }
  const removeText = (idx: number) => {
    if (textItems.length <= 1) return
    onUpdate({ ...comp, components: textItems.filter((_: any, i: number) => i !== idx) })
  }
  const addText = () => {
    if (textItems.length >= 3) return
    onUpdate({ ...comp, components: [...textItems, { type: CT.TEXT_DISPLAY, content: "" }] })
  }
  const handleTextDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = textIds.indexOf(String(active.id))
    const newIndex = textIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    onUpdate({ ...comp, components: arrayMove([...textItems], oldIndex, newIndex) })
  }

  const replaceAccessory = (type: "thumbnail" | "button" | "link-button") => {
    if (type === "thumbnail") {
      onUpdate({ ...comp, accessory: { type: CT.THUMBNAIL, media: { url: "" } } })
    } else if (type === "button") {
      onUpdate({ ...comp, accessory: { type: CT.BUTTON, style: 1, label: "Botao", custom_id: generateButtonId() } })
    } else if (type === "link-button") {
      onUpdate({ ...comp, accessory: { type: CT.BUTTON, style: 5, label: "Link", url: "" } })
    }
  }

  return (
    <div className="grid grid-cols-[1fr_min-content] gap-4 items-start">
      <div className="space-y-1 min-w-0">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleTextDragEnd}>
          <SortableContext items={textIds} strategy={verticalListSortingStrategy}>
            {textItems.map((txt: any, idx: number) => (
              <SortableSectionText
                key={textIds[idx]}
                id={textIds[idx]}
                content={txt.content || ""}
                onChange={(val: string) => updateText(idx, val)}
                onRemove={() => removeText(idx)}
                canRemove={textItems.length > 1}
                availableEmojis={availableEmojis}
              />
            ))}
          </SortableContext>
        </DndContext>
        {textItems.length < 3 && (
          <button
            onClick={addText}
            className="flex items-center gap-1.5 w-full px-2 py-1 rounded-md text-xs text-[#b5bac1]/50 hover:text-[#b5bac1] hover:bg-[#2b2d31] transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Adicionar componente em linha
          </button>
        )}
      </div>

      <div className="relative flex-shrink-0">
        <button
          onClick={() => {
            const firstText = textItems[0]
            if (firstText) {
              onUpdate({ type: CT.TEXT_DISPLAY, content: firstText.content || "" })
            }
          }}
          className="absolute -top-2 -right-2 z-10 p-0.5 rounded-full bg-[#1e1f22] text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-colors"
          title="Remover acessorio (voltar para texto)"
        >
          <X className="w-3 h-3" />
        </button>

        {accessoryType === "thumbnail" && (
          <Popover>
            <PopoverTrigger asChild>
              <div className="w-[44px] h-[44px] rounded-lg bg-[#2b2d31] border border-[#3f4147] hover:border-[#4f545c] flex items-center justify-center cursor-pointer overflow-hidden transition-colors">
                {comp.accessory?.media?.url && !comp.accessory.media.url.startsWith("{") && !comp.accessory.media.url.startsWith("$") ? (
                  <img
                    src={comp.accessory.media.url}
                    alt="thumb"
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-[#b5bac1]/30" />
                )}
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-3 space-y-3" align="end">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">URL da Imagem</Label>
                <Input
                  value={comp.accessory?.media?.url || ""}
                  onChange={(e) => onUpdate({ ...comp, accessory: { ...comp.accessory, type: CT.THUMBNAIL, media: { url: e.target.value } } })}
                  placeholder="URL ou {placeholder}"
                  className="h-7 text-xs font-mono"
                  autoFocus
                />
              </div>
              <Separator />
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Trocar tipo</Label>
                <div className="flex gap-1">
                  <button onClick={() => replaceAccessory("button")} className="flex-1 px-2 py-1 rounded text-[10px] bg-[#2b2d31] hover:bg-[#36393f] border border-[#3f4147] text-[#b5bac1] transition-colors">Botao</button>
                  <button onClick={() => replaceAccessory("link-button")} className="flex-1 px-2 py-1 rounded text-[10px] bg-[#2b2d31] hover:bg-[#36393f] border border-[#3f4147] text-[#b5bac1] transition-colors">Link</button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {accessoryType === "button" && (
          <Popover>
            <PopoverTrigger asChild>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer select-none border border-white/10 transition-all hover:brightness-110 ${getButtonColor(comp.accessory?.style || 1, comp.accessory?.disabled)}`}>
                {comp.accessory?.emoji && <EmojiDisplay emoji={comp.accessory.emoji} />}
                <span className="truncate max-w-[80px]">{comp.accessory?.label || "..."}</span>
                {comp.accessory?.style === 5 && <ExternalLink className="w-3 h-3 opacity-60" />}
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-0" align="end">
              <ButtonEditPopover
                button={comp.accessory || {}}
                onUpdate={(updated: any) => onUpdate({ ...comp, accessory: updated })}
                onRemove={() => replaceAccessory("thumbnail")}
                availableEmojis={availableEmojis}
                isSys={SYSTEM_BUTTONS.some((s) => s.custom_id === comp.accessory?.custom_id)}
                removeLabel="Trocar para Miniatura"
              />
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  )
}

function SortableSectionText({ id, content, onChange, onRemove, canRemove, availableEmojis = [] }: {
  id: string
  content: string
  onChange: (val: string) => void
  onRemove: () => void
  canRemove: boolean
  availableEmojis?: any[]
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const [editing, setEditing] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus()
      const len = textareaRef.current.value.length
      textareaRef.current.setSelectionRange(len, len)
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [editing])

  return (
    <div ref={setNodeRef} style={style} className={isDragging ? "opacity-50 z-50" : ""}>
      <div className={"group/txt flex items-start gap-1"}>
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing opacity-30 group-hover/txt:opacity-70 hover:opacity-100 mt-1.5 touch-none flex-shrink-0 p-0.5"
        >
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50" />
        </div>
        <div className="flex-1 min-w-0">
          {editing ? (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => {
                onChange(e.target.value)
                if (textareaRef.current) {
                  textareaRef.current.style.height = "auto"
                  textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
                }
              }}
              onBlur={() => setEditing(false)}
              placeholder="Texto com **markdown**..."
              className="w-full min-h-[28px] bg-transparent border-0 outline-none resize-none text-sm text-foreground/80 placeholder:text-muted-foreground/25 leading-relaxed"
              rows={1}
            />
          ) : !content ? (
            <div
              onClick={() => setEditing(true)}
              className="min-h-[28px] text-sm text-muted-foreground/25 cursor-text py-0.5 leading-relaxed"
            >
              Texto com **markdown**...
            </div>
          ) : (
            <div
              onClick={() => setEditing(true)}
              className="min-h-[28px] text-sm text-[#dbdee1] cursor-text py-0.5 leading-relaxed whitespace-pre-wrap"
            >
              <MarkdownText text={content} availableEmojis={availableEmojis} />
            </div>
          )}
        </div>
        {canRemove && (
          <button
            onClick={onRemove}
            className="opacity-0 group-hover/txt:opacity-80 mt-1 p-0.5 hover:bg-destructive/10 rounded text-muted-foreground/30 hover:text-destructive transition-colors flex-shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  )
}

function InlineActionRow({ comp, onUpdate, availableEmojis }: { comp: any; onUpdate: (c: any) => void; availableEmojis: any[] }) {
  const { buttons: SYSTEM_BUTTONS, selects: SYSTEM_SELECTS, mixMode } = useSys()
  const items: any[] = comp.components || []
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const buttonIds = useMemo(() => items.map((_: any, i: number) => `btn-${i}`), [items.length])
  const hasSelect = items.some((c: any) => c.type === CT.STRING_SELECT)

  if (hasSelect) {
    const selectComp = items.find((c: any) => c.type === CT.STRING_SELECT)
    const sysSel = SYSTEM_SELECTS.find((x) => x.custom_id === selectComp?.custom_id)
    if (sysSel || mixMode) {
      return (
        <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#1e1f22] px-3 py-2">
          <Hash className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <input
            value={selectComp?.placeholder || ""}
            onChange={(e) => onUpdate({ ...comp, components: [{ ...selectComp, placeholder: e.target.value }] })}
            placeholder={sysSel?.placeholder || "Texto do menu"}
            className="flex-1 min-w-0 bg-transparent text-sm text-[#dbdee1] outline-none placeholder:text-[#6d6f78]"
          />
          <span className="flex-shrink-0 text-[10px] text-yellow-500/70 flex items-center gap-1">
            <Zap className="w-3 h-3" /> {sysSel?.label ?? "Menu do sistema"}
          </span>
        </div>
      )
    }
    return (
      <InlineStringSelect
        component={selectComp}
        onUpdate={(updated: any) => onUpdate({ ...comp, components: [updated] })}
        availableEmojis={availableEmojis}
      />
    )
  }

  const updateButton = (idx: number, updated: any) => {
    const newItems = [...items]
    newItems[idx] = updated
    onUpdate({ ...comp, components: newItems })
  }
  const removeButton = (idx: number) => {
    onUpdate({ ...comp, components: items.filter((_: any, i: number) => i !== idx) })
  }
  const addButton = (isLink: boolean) => {
    if (items.length >= 5) return
    const btn: any = isLink
      ? { type: CT.BUTTON, style: 5, label: "Link", url: "" }
      : { type: CT.BUTTON, style: 2, label: "Botao", custom_id: generateButtonId() }
    onUpdate({ ...comp, components: [...items, btn] })
  }
  const addSystemBtn = (sysBtn: SysBtn) => {
    if (items.length >= 5) return
    onUpdate({ ...comp, components: [...items, { type: CT.BUTTON, style: sysBtn.style, label: sysBtn.label, custom_id: sysBtn.custom_id }] })
  }
  const handleButtonDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = buttonIds.indexOf(String(active.id))
    const newIndex = buttonIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    onUpdate({ ...comp, components: arrayMove([...items], oldIndex, newIndex) })
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleButtonDragEnd}>
        <SortableContext items={buttonIds} strategy={horizontalListSortingStrategy}>
          {items.map((btn: any, idx: number) => (
            <SortableButtonPill
              key={buttonIds[idx]}
              id={buttonIds[idx]}
              button={btn}
              onUpdate={(u: any) => updateButton(idx, u)}
              onRemove={() => removeButton(idx)}
              availableEmojis={availableEmojis}
            />
          ))}
        </SortableContext>
      </DndContext>

      {items.length < 5 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-muted-foreground/40 hover:text-muted-foreground border border-dashed border-border/20 hover:border-border/50 transition-colors">
              <Plus className="w-3 h-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" collisionPadding={12} className="w-52">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/60">Botoes</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => addButton(false)} className="gap-2">
              <SquareMousePointer className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-xs">Botao</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => addButton(true)} className="gap-2">
              <Link2 className="w-3.5 h-3.5 text-zinc-400" />
              <span className="text-xs">Botao de link</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-yellow-500/60">
              <Zap className="w-3 h-3 inline mr-1" />
              Sistema
            </DropdownMenuLabel>
            {SYSTEM_BUTTONS.map((sysBtn) => (
              <DropdownMenuItem
                key={sysBtn.custom_id}
                onClick={() => addSystemBtn(sysBtn)}
                className="gap-2"
                disabled={items.some((b: any) => b.custom_id === sysBtn.custom_id)}
              >
                <Zap className="w-3.5 h-3.5 text-yellow-400" />
                <div className="flex-1">
                  <p className="text-xs">{sysBtn.label}</p>
                  <p className="text-[10px] text-muted-foreground">{sysBtn.description}</p>
                </div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

function SortableButtonPill({ id, button, onUpdate, onRemove, availableEmojis }: {
  id: string
  button: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
}) {
  const { buttons: SYSTEM_BUTTONS } = useSys()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wasDragging = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const isSys = SYSTEM_BUTTONS.some((s) => s.custom_id === button.custom_id)
  const bColor = getButtonColor(button.style, button.disabled)

  useEffect(() => {
    if (isDragging) {
      wasDragging.current = true
      setPopoverOpen(false)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging && wasDragging.current) {
      const t = setTimeout(() => { wasDragging.current = false }, 200)
      return () => clearTimeout(t)
    }
  }, [isDragging])

  return (
    <Popover open={popoverOpen} onOpenChange={(open) => {
      if (wasDragging.current) return
      setPopoverOpen(open)
    }}>
      <PopoverTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-medium cursor-grab active:cursor-grabbing select-none border border-white/10 transition-all hover:brightness-110 ${bColor}${isDragging ? " opacity-50 z-50" : ""}`}
        >
          {button.emoji && <EmojiDisplay emoji={button.emoji} />}
          <span className="truncate max-w-[120px]">{button.label || "..."}</span>
          {button.style === 5 && <ExternalLink className="w-3 h-3 opacity-60" />}
          {isSys && <Zap className="w-2.5 h-2.5 text-yellow-400 flex-shrink-0" />}
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start" side="bottom">
        <ButtonEditPopover
          button={button}
          onUpdate={onUpdate}
          onRemove={onRemove}
          availableEmojis={availableEmojis}
          isSys={isSys}
        />
      </PopoverContent>
    </Popover>
  )
}

function ButtonEditPopover({ button, onUpdate, onRemove, availableEmojis, isSys, removeLabel }: {
  button: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
  isSys: boolean
  removeLabel?: string
}) {
  const { buttons: SYSTEM_BUTTONS, mixMode } = useSys()
  const sysInfo = SYSTEM_BUTTONS.find((s) => s.custom_id === button.custom_id)

  return (
    <div className="p-3 space-y-3">
      <div className="space-y-1">
        <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Label</Label>
        <Input
          value={button.label || ""}
          onChange={(e) => onUpdate({ ...button, label: e.target.value })}
          placeholder="Label do botao"
          className="h-7 text-xs"
          autoFocus
        />
      </div>

      <div className="space-y-1">
        <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">
          {button.style === 5 ? "URL" : mixMode ? "Ação" : "Custom ID"}
        </Label>
        {button.style === 5 ? (
          <Input
            value={button.url || ""}
            onChange={(e) => onUpdate({ ...button, url: e.target.value })}
            placeholder="https://..."
            className="h-7 text-xs font-mono"
          />
        ) : mixMode ? (
          <select
            value={button.custom_id || ""}
            onChange={(e) => onUpdate({ ...button, custom_id: e.target.value })}
            className="h-7 w-full rounded-md border border-input bg-background/40 px-2 text-xs"
          >
            {SYSTEM_BUTTONS.map((s) => (
              <option key={s.custom_id} value={s.custom_id}>{s.label}</option>
            ))}
          </select>
        ) : (
          <div className="flex gap-1">
            <Input
              value={button.custom_id || ""}
              onChange={(e) => onUpdate({ ...button, custom_id: e.target.value })}
              placeholder="Custom ID"
              className="h-7 text-xs font-mono flex-1"
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 flex-shrink-0"
                  onClick={() => onUpdate({ ...button, custom_id: generateCustomId() })}
                >
                  <Shuffle className="w-3 h-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent><p className="text-xs">Gerar ID</p></TooltipContent>
            </Tooltip>
          </div>
        )}
        {isSys && sysInfo && (
          <p className="text-[9px] text-yellow-500/70 mt-0.5">Sistema: {sysInfo.description}</p>
        )}
      </div>

      <div className="space-y-1">
        <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Estilo</Label>
        <div className="flex gap-1">
          {([1, 2, 3, 4, 5] as const).map((s) => (
            <Tooltip key={s}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => {
                    const updated: any = { ...button, style: s }
                    if (s === 5) { delete updated.custom_id; updated.url = updated.url || "" }
                    else { delete updated.url; if (!updated.custom_id) updated.custom_id = generateButtonId() }
                    onUpdate(updated)
                  }}
                  className={`w-7 h-7 rounded-md text-[10px] font-bold transition-all ${BUTTON_STYLES[s].cls} ${button.style === s ? "ring-2 ring-white/40 scale-105" : "opacity-40 hover:opacity-70"}`
                  }
                >
                  {BUTTON_STYLES[s].icon}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top"><p className="text-xs">{BUTTON_STYLES[s].label}</p></TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Emoji</Label>
        <EmojiInput
          value={button.emoji}
          onChange={(emoji: any) => onUpdate({ ...button, emoji: emoji || null })}
          availableEmojis={availableEmojis}
        />
      </div>

      <Separator />

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{button.disabled ? "Desativado" : "Ativo"}</span>
        <Switch
          checked={button.disabled === true}
          onCheckedChange={(v: boolean) => onUpdate({ ...button, disabled: v || undefined })}
          className="scale-75"
        />
      </div>

      {isSys && (
        <Badge variant="outline" className="text-[9px] border-yellow-500/30 text-yellow-500 gap-1">
          <Zap className="w-2.5 h-2.5" /> Sistema
        </Badge>
      )}

      <button
        onClick={onRemove}
        className="w-full text-left flex items-center gap-2 px-2 py-1.5 -mx-1 rounded text-xs text-destructive/70 hover:bg-destructive/10 hover:text-destructive transition-colors"
      >
        <Trash2 className="w-3 h-3" />
        {removeLabel || "Remover botao"}
      </button>
    </div>
  )
}

function InlineStringSelect({ component, onUpdate, availableEmojis }: { component: any; onUpdate: (c: any) => void; availableEmojis: any[] }) {
  const options: any[] = component.options || []
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const optionIds = useMemo(() => options.map((_: any, i: number) => `opt-${i}`), [options.length])

  const minValues = component.min_values ?? 1
  const maxValues = component.max_values ?? 1

  const updateOption = (idx: number, updated: any) => {
    const newOpts = [...options]
    newOpts[idx] = updated
    onUpdate({ ...component, options: newOpts })
  }
  const removeOption = (idx: number) => {
    onUpdate({ ...component, options: options.filter((_: any, i: number) => i !== idx) })
  }
  const addOption = () => {
    if (options.length >= 25) return
    onUpdate({
      ...component,
      options: [...options, { label: "Nova opcao", value: generateSelectValue(), description: null, emoji: null, default: false }],
    })
  }
  const handleOptionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = optionIds.indexOf(String(active.id))
    const newIndex = optionIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    onUpdate({ ...component, options: arrayMove([...options], oldIndex, newIndex) })
  }

  return (
    <div className="rounded-md bg-black/20 border border-white/10 p-2.5 pl-3 space-y-1.5">
      <Popover>
        <PopoverTrigger asChild>
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/[0.03] cursor-pointer transition-colors">
            <Pencil className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
            <span className="text-xs text-foreground/50 flex-1 truncate">
              {component.placeholder || "Configuracoes do Select"}
            </span>
            <Badge variant="outline" className={`text-[9px] px-1.5 h-4 ${minValues > maxValues ? "border-destructive/50 text-destructive" : "border-border/50 text-muted-foreground"}`
            }>
              {minValues > maxValues && "Inv. "}
              {minValues === maxValues ? minValues : `${minValues} \u2013 ${maxValues}`}
            </Badge>
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-3 space-y-3" align="start">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Custom ID</Label>
            <div className="flex gap-1">
              <Input
                value={component.custom_id || ""}
                onChange={(e) => onUpdate({ ...component, custom_id: e.target.value })}
                className="h-7 text-xs font-mono flex-1"
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onUpdate({ ...component, custom_id: generateCustomId() })}>
                    <Shuffle className="w-3 h-3" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent><p className="text-xs">Gerar ID</p></TooltipContent>
              </Tooltip>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Placeholder</Label>
            <Input
              value={component.placeholder || ""}
              onChange={(e) => onUpdate({ ...component, placeholder: e.target.value })}
              placeholder="Selecione uma opcao..."
              className="h-7 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Min</Label>
              <NumericInput
                min={1}
                max={options.length || 1}
                value={String(minValues)}
                onValueChange={(v) => onUpdate({ ...component, min_values: Math.max(1, Number.parseInt(v) || 1) })}
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Max</Label>
              <NumericInput
                min={1}
                max={options.length || 1}
                value={String(maxValues)}
                onValueChange={(v) => onUpdate({ ...component, max_values: Math.max(1, Number.parseInt(v) || 1) })}
                className="h-7 text-xs"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Desativado</span>
            <Switch
              checked={component.disabled === true}
              onCheckedChange={(v: boolean) => onUpdate({ ...component, disabled: v || undefined })}
              className="scale-75"
            />
          </div>
        </PopoverContent>
      </Popover>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleOptionDragEnd}>
        <SortableContext items={optionIds} strategy={verticalListSortingStrategy}>
          {options.map((opt: any, idx: number) => (
            <SortableSelectOption
              key={optionIds[idx]}
              id={optionIds[idx]}
              opt={opt}
              onUpdate={(updated: any) => updateOption(idx, updated)}
              onRemove={() => removeOption(idx)}
              availableEmojis={availableEmojis}
              disabled={!!component.disabled}
            />
          ))}
        </SortableContext>
      </DndContext>

      {options.length < 25 && (
        <button
          onClick={addOption}
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
        >
          <Plus className="w-3 h-3" />
          Nova opcao
        </button>
      )}
    </div>
  )
}

function SortableSelectOption({ id, opt, onUpdate, onRemove, availableEmojis, disabled }: {
  id: string
  opt: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
  disabled: boolean
}) {
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wasDragging = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  useEffect(() => {
    if (isDragging) {
      wasDragging.current = true
      setPopoverOpen(false)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging && wasDragging.current) {
      const t = setTimeout(() => { wasDragging.current = false }, 200)
      return () => clearTimeout(t)
    }
  }, [isDragging])

  return (
    <Popover open={popoverOpen} onOpenChange={(open) => {
      if (wasDragging.current) return
      setPopoverOpen(open)
    }}>
      <PopoverTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border cursor-grab active:cursor-grabbing select-none transition-colors ${isDragging ? "opacity-50 z-50 " : ""}${disabled
              ? "bg-[#2b2d32] border-white/5 text-muted-foreground/50"
              : "bg-[#36393f] border-white/10 hover:bg-[#36393f]/70 text-foreground/80"}`
          }>
            {opt.emoji && <EmojiDisplay emoji={opt.emoji} />}
            <div className="flex-1 min-w-0">
              <span className="text-sm truncate block">{opt.label || "..."}</span>
              {opt.description && <span className="text-[10px] text-muted-foreground/40 truncate block">{opt.description}</span>}
            </div>
            {opt.default && (
              <Badge className="text-[8px] px-1 h-4 bg-[#5865F2]/20 text-[#5865F2] border-[#5865F2]/30">Padrao</Badge>
            )}
          </div>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3 space-y-2" align="start">
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Label</Label>
          <Input
            value={opt.label || ""}
            onChange={(e) => onUpdate({ ...opt, label: e.target.value })}
            className="h-7 text-xs"
            autoFocus
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Descricao</Label>
          <Input
            value={opt.description || ""}
            onChange={(e) => onUpdate({ ...opt, description: e.target.value || null })}
            placeholder="Opcional"
            className="h-7 text-xs"
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Emoji</Label>
          <EmojiInput
            value={opt.emoji}
            onChange={(emoji: any) => onUpdate({ ...opt, emoji })}
            availableEmojis={availableEmojis}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Padrao</span>
          <Switch
            checked={opt.default === true}
            onCheckedChange={(v: boolean) => onUpdate({ ...opt, default: v || false })}
            className="scale-75"
          />
        </div>
        <Separator />
        <button
          onClick={onRemove}
          className="w-full text-left flex items-center gap-2 px-1 py-1 rounded text-xs text-destructive/70 hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Remover opcao
        </button>
      </PopoverContent>
    </Popover>
  )
}

function InlineMediaGallery({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  const items: any[] = comp.items || []
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const itemIds = useMemo(() => items.map((_: any, i: number) => `gal-${i}`), [items.length])

  const updateItem = (idx: number, updated: any) => {
    const newItems = [...items]
    newItems[idx] = updated
    onUpdate({ ...comp, items: newItems })
  }
  const removeItem = (idx: number) => {
    onUpdate({ ...comp, items: items.filter((_: any, i: number) => i !== idx) })
  }
  const addItem = () => {
    if (items.length >= 10) return
    onUpdate({ ...comp, items: [...items, { media: { url: "" }, description: null, spoiler: false }] })
  }
  const handleItemDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = itemIds.indexOf(String(active.id))
    const newIndex = itemIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    onUpdate({ ...comp, items: arrayMove([...items], oldIndex, newIndex) })
  }

  return (
    <div className="flex flex-wrap gap-2 items-start">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleItemDragEnd}>
        <SortableContext items={itemIds} strategy={horizontalListSortingStrategy}>
          {items.map((item: any, idx: number) => (
            <SortableGalleryItem
              key={itemIds[idx]}
              id={itemIds[idx]}
              item={item}
              onUpdate={(updated: any) => updateItem(idx, updated)}
              onRemove={() => removeItem(idx)}
            />
          ))}
        </SortableContext>
      </DndContext>

      {items.length < 10 && (
        <button
          onClick={addItem}
          className="w-20 h-20 rounded-lg border border-dashed border-border/20 hover:border-border/50 flex items-center justify-center text-muted-foreground/20 hover:text-muted-foreground/50 transition-colors"
        >
          <Plus className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}

function SortableGalleryItem({ id, item, onUpdate, onRemove }: {
  id: string
  item: any
  onUpdate: (u: any) => void
  onRemove: () => void
}) {
  const { mixMode, imageUrl } = useSys()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wasDragging = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  useEffect(() => {
    if (isDragging) {
      wasDragging.current = true
      setPopoverOpen(false)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging && wasDragging.current) {
      const t = setTimeout(() => { wasDragging.current = false }, 200)
      return () => clearTimeout(t)
    }
  }, [isDragging])

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group/gal relative ${isDragging ? "opacity-50 z-50" : ""}`}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onRemove() }}
        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-destructive/80 text-white flex items-center justify-center opacity-0 group-hover/gal:opacity-100 transition-opacity z-10 hover:bg-destructive"
      >
        <X className="w-2.5 h-2.5" />
      </button>

      <Popover open={popoverOpen} onOpenChange={(open) => {
        if (wasDragging.current) return
        setPopoverOpen(open)
      }}>
        <PopoverTrigger asChild>
          <div
            {...attributes}
            {...listeners}
            className="w-20 h-20 rounded-lg bg-muted/15 border border-border/25 flex items-center justify-center cursor-grab active:cursor-grabbing overflow-hidden hover:border-border/50 transition-colors select-none"
          >
            {(item.media?.url === "{imagem}" && imageUrl) || (item.media?.url && !item.media.url.startsWith("{") && !item.media.url.startsWith("$")) ? (
              <img
                src={item.media.url === "{imagem}" ? (imageUrl as string) : item.media.url}
                alt=""
                className="w-full h-full object-cover pointer-events-none"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
              />
            ) : (
              <ImageIcon className="w-6 h-6 text-muted-foreground/20" />
            )}
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-3 space-y-2" align="start">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">URL da imagem</Label>
            <Input
              value={item.media?.url || ""}
              onChange={(e) => onUpdate({ ...item, media: { url: e.target.value } })}
              placeholder="URL da imagem ou {placeholder}"
              className="h-7 text-xs font-mono"
              autoFocus
            />
            {mixMode && (
              <button
                onClick={() => onUpdate({ ...item, media: { url: "{imagem}" } })}
                className="mt-1 w-full rounded border border-primary/30 bg-primary/10 px-2 py-1 text-[10px] text-primary hover:bg-primary/15"
              >
                Usar a imagem 16:9 gerada pelo bot
              </button>
            )}
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Descricao</Label>
            <Input
              value={item.description || ""}
              onChange={(e) => onUpdate({ ...item, description: e.target.value || null })}
              placeholder="Opcional"
              className="h-7 text-xs"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Spoiler</span>
            <Switch
              checked={item.spoiler === true}
              onCheckedChange={(v: boolean) => onUpdate({ ...item, spoiler: v || undefined })}
              className="scale-75"
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function InlineFile({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  return (
    <div className="flex items-center gap-3 p-2.5 bg-muted/10 rounded-lg border border-border/15">
      <FileIcon className="w-8 h-8 text-muted-foreground/40 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <Input
          value={comp.file?.url || ""}
          onChange={(e) => onUpdate({ ...comp, file: { url: e.target.value } })}
          placeholder="attachment://arquivo.pdf"
          className="h-7 text-xs font-mono"
        />
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Switch
          checked={comp.spoiler === true}
          onCheckedChange={(v: boolean) => onUpdate({ ...comp, spoiler: v || undefined })}
          className="scale-75"
        />
        <span className="text-[10px] text-muted-foreground">Spoiler</span>
      </div>
    </div>
  )
}

function AddComponentMenu({ onAdd, onAddSystemButton, onAddSelectMenu, onAddSystemSelect, hideSystemButtons = false }: {
  onAdd: (type: number) => void
  onAddSystemButton: (btn: SysBtn) => void
  onAddSelectMenu: () => void
  onAddSystemSelect?: (sel: SysSelect) => void
  hideSystemButtons?: boolean
}) {
  const { buttons: SYSTEM_BUTTONS, selects: SYSTEM_SELECTS, mixMode } = useSys()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/[0.03] transition-colors w-full">
          <Plus className="w-4 h-4" />
          Adicionar componente
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" collisionPadding={12} className="w-64">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/60">Componentes</DropdownMenuLabel>
        {COMPONENT_TYPES.map((ct) => (
          <DropdownMenuItem key={ct.type} onClick={() => onAdd(ct.type)} className="gap-2.5">
            <ct.icon className={`w-4 h-4 ${ct.color}`} />
            <div className="flex-1">
              <p className="text-sm">{ct.label}</p>
              <p className="text-[10px] text-muted-foreground">{ct.description}</p>
            </div>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {mixMode ? (
          SYSTEM_SELECTS.map((sel) => (
            <DropdownMenuItem key={sel.custom_id} onClick={() => onAddSystemSelect?.(sel)} className="gap-2.5">
              <Hash className="w-4 h-4 text-blue-400" />
              <div className="flex-1">
                <p className="text-sm">{sel.label}</p>
                <p className="text-[10px] text-muted-foreground">Menu do sistema · o bot preenche as opções</p>
              </div>
            </DropdownMenuItem>
          ))
        ) : (
          <DropdownMenuItem onClick={onAddSelectMenu} className="gap-2.5">
            <Hash className="w-4 h-4 text-blue-400" />
            <div className="flex-1">
              <p className="text-sm">Select Menu</p>
              <p className="text-[10px] text-muted-foreground">Menu de selecao com opcoes</p>
            </div>
          </DropdownMenuItem>
        )}
        {!hideSystemButtons && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-yellow-500/60">
              <Zap className="w-3 h-3 inline mr-1" />
              Botoes do Sistema
            </DropdownMenuLabel>
            {SYSTEM_BUTTONS.map((btn) => (
              <DropdownMenuItem key={btn.custom_id} onClick={() => onAddSystemButton(btn)} className="gap-2.5">
                <Zap className="w-3.5 h-3.5 text-yellow-400" />
                <div className="flex-1">
                  <p className="text-sm">{btn.label}</p>
                  <p className="text-[10px] text-muted-foreground">{btn.description}</p>
                </div>
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function EmojiDisplay({ emoji }: { emoji: any }) {
  const { emojis } = useSys()
  if (!emoji) return null
  const ref = typeof emoji === "string" ? emoji.match(/^\{emoji:([a-zA-Z0-9_]+)\}$/) : null
  if (ref) {
    const e = emojis.find((x: any) => x.nome === ref[1])
    if (e?.url) return <img src={e.url} alt={`:${ref[1]}:`} className="w-4 h-4 inline-block object-contain" />
    if (e?.formato) return <span className="text-sm leading-none">{e.formato}</span>
  }
  if (typeof emoji === "string") return <span className="text-sm leading-none">{emoji}</span>
  if (emoji.id) {
    const animated = emoji.animated || false
    const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${animated ? "gif" : "webp"}?size=48`
    return <img src={url} alt={`:${emoji.name}:`} className="w-4 h-4 inline-block object-contain" />
  }
  return <span className="text-sm leading-none">{emoji.name || ""}</span>
}

function PlaceholdersBar({ placeholders, availableEmojis }: { placeholders: { key: string; description: string }[]; availableEmojis: any[] }) {
  const bot = availableEmojis
    .filter((e: any) => e.url || e.id)
    .map((e: any) => ({ nome: e.nome, url: e.url || `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "webp"}?size=48`, label: e.label, grupo: e.grupo, pendente: e.pendente }))
  const padrao = availableEmojis.filter((e: any) => !e.url && !e.id).map((e: any) => ({ nome: e.nome, formato: e.formato }))
  return (
    <div className="space-y-2 rounded-xl border border-border/40 bg-card/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300/80">
          <Info className="h-3.5 w-3.5" /> Placeholders · clique para copiar
        </span>
        {availableEmojis.length > 0 && <EmojiPicker bot={bot} padrao={padrao} align="end" />}
      </div>
      <PlaceholderChips placeholders={placeholders.map((p) => ({ chave: p.key, descricao: p.description, exemplo: "" }))} />
    </div>
  )
}

export function EmojiInput({ value, onChange, availableEmojis }: {
  value: any
  onChange: (emoji: any) => void
  availableEmojis: any[]
}) {
  const [search, setSearch] = useState("")
  const displayValue = useMemo(() => {
    if (!value) return ""
    if (typeof value === "string") return value
    if (value?.name) return value.name
    return ""
  }, [value])

  const filtered = useMemo(() => {
    if (!search) return availableEmojis.slice(0, 20)
    return availableEmojis.filter((e: any) => e.nome.toLowerCase().includes(search.toLowerCase())).slice(0, 20)
  }, [availableEmojis, search])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="h-7 w-10 rounded-md border border-border/40 bg-background/50 flex items-center justify-center text-sm hover:bg-muted transition-colors flex-shrink-0">
          {displayValue || <Smile className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="end">
        <div className="p-2 border-b border-border/40 space-y-1.5">
          <Input
            value={displayValue}
            onChange={(e) => {
              const val = e.target.value
              if (!val) { onChange(null); return }
              if ([...val].length <= 2) {
                onChange(val)
              } else {
                onChange({ name: val, id: null })
              }
            }}
            placeholder="Unicode ou nome"
            className="h-7 text-xs"
          />
          {availableEmojis.length > 0 && (
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar emoji do bot..."
                className="h-6 pl-6 text-[10px]"
              />
            </div>
          )}
        </div>
        {availableEmojis.length > 0 && (
          <ScrollArea className="h-32">
            <div className="grid grid-cols-5 gap-0.5 p-1">
              {filtered.map((e: any) => (
                <Tooltip key={e.nome}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onChange({ name: e.nome, id: e.id })}
                      className="w-9 h-9 rounded hover:bg-muted flex items-center justify-center transition-colors"
                    >
                      {e.url ? (
                        <img src={e.url} alt={e.nome} className="w-5 h-5 object-contain" />
                      ) : (
                        <span className="text-sm">{e.formato}</span>
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top"><p className="text-xs">{e.nome}</p></TooltipContent>
                </Tooltip>
              ))}
            </div>
          </ScrollArea>
        )}
        <div className="p-1 border-t border-border/40">
          <button
            onClick={() => { onChange(null) }}
            className="w-full px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-colors text-left"
          >
            Limpar emoji
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function DiscordPreview({ components, availableEmojis = [] }: { components: any[]; availableEmojis?: any[] }) {
  if (!components || components.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <Eye className="w-8 h-8 text-[#949ba4]/30 mb-2" />
        <p className="text-sm text-[#949ba4]">Sem componentes</p>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      {components.map((comp: any, i: number) => (
        <PreviewComponent key={i} component={comp} availableEmojis={availableEmojis} />
      ))}
    </div>
  )
}

function PreviewComponent({ component, availableEmojis = [] }: { component: any; availableEmojis?: any[] }) {
  switch (component.type) {
    case CT.TEXT_DISPLAY:
      return (
        <div className="text-[#dbdee1] text-sm whitespace-pre-wrap leading-[1.375rem] py-0.5">
          <MarkdownText text={component.content || ""} availableEmojis={availableEmojis} />
        </div>
      )
    case CT.SEPARATOR:
      return component.divider !== false ? (
        <div className={component.spacing === 2 ? "py-4" : "py-2"}>
          <div className="border-t border-[#80848e]/50" />
        </div>
      ) : (
        <div className={component.spacing === 2 ? "h-8" : "h-4"} />
      )
    case CT.SECTION:
      return (
        <div className="grid grid-cols-[1fr_auto] gap-3 items-center py-1">
          <div className="text-[#dbdee1] text-sm whitespace-pre-wrap space-y-0.5 leading-[1.375rem]">
            {(component.components || []).map((txt: any, ti: number) => (
              <MarkdownText key={ti} text={txt.content || ""} availableEmojis={availableEmojis} />
            ))}
          </div>
          {component.accessory?.type === CT.BUTTON ? (
            <div className={`inline-flex items-center gap-1.5 px-4 py-[7px] rounded-[4px] text-sm font-medium flex-shrink-0 ${BUTTON_STYLES[component.accessory.style || 1]?.cls || "bg-[#4e5058] text-white"}`}>
              {component.accessory.emoji && (
                <span className="text-sm inline-flex items-center">
                  <EmojiDisplay emoji={component.accessory.emoji} />
                </span>
              )}
              {component.accessory.label || "Botao"}
              {component.accessory.style === 5 && <ExternalLink className="w-3 h-3 ml-0.5 opacity-60" />}
            </div>
          ) : component.accessory?.type === CT.THUMBNAIL ? (
            <div className="w-16 h-16 rounded-lg bg-[#2b2d31] flex items-center justify-center flex-shrink-0 overflow-hidden">
              {component.accessory?.media?.url && !component.accessory.media.url.startsWith("{") && !component.accessory.media.url.startsWith("$") ? (
                <img src={component.accessory.media.url} alt="" className="w-full h-full object-cover rounded-lg" onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }} />
              ) : component.accessory?.media?.url ? (
                <span className="text-[9px] text-[#949ba4] font-mono text-center px-1 break-all">{component.accessory.media.url}</span>
              ) : (
                <ImageIcon className="w-5 h-5 text-[#949ba4]/30" />
              )}
            </div>
          ) : null}
        </div>
      )
    case CT.ACTION_ROW:
      return (
        <div className="flex flex-wrap gap-2 py-1">
          {(component.components || []).map((child: any, i: number) => {
            if (child.type === CT.STRING_SELECT) {
              return (
                <div key={i} className="w-full bg-[#1e1f22] rounded-[4px] px-3 py-2.5 text-sm text-[#949ba4] border border-[#1e1f22] hover:border-[#040405] cursor-pointer">
                  {child.placeholder || "Selecione uma opcao"}
                </div>
              )
            }
            const bstyle = BUTTON_STYLES[child.style || 1]
            return (
              <div key={i} className={`inline-flex items-center gap-1.5 px-4 py-[7px] rounded-[4px] text-sm font-medium ${bstyle?.cls || "bg-[#4e5058] text-white"} ${child.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                {child.emoji && (
                  <span className="text-sm inline-flex items-center">
                    <EmojiDisplay emoji={child.emoji} />
                  </span>
                )}
                {child.label}
                {child.style === 5 && <ExternalLink className="w-3 h-3 ml-0.5 opacity-60" />}
              </div>
            )
          })}
        </div>
      )
    case CT.MEDIA_GALLERY:
      return (
        <div className="flex flex-wrap gap-1.5 py-1">
          {(component.items || []).map((item: any, i: number) => (
            <div key={i} className="w-40 h-24 rounded-lg bg-[#2b2d31] overflow-hidden flex items-center justify-center">
              {item.media?.url ? (
                <img src={item.media.url} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }} />
              ) : (
                <ImageIcon className="w-6 h-6 text-[#949ba4]/30" />
              )}
            </div>
          ))}
        </div>
      )
    case CT.FILE:
      return (
        <div className="flex items-center gap-3 p-3 bg-[#2b2d31] rounded-lg border border-[#232428] w-fit my-1">
          <div className="w-10 h-10 rounded-md bg-[#5865F2]/10 flex items-center justify-center">
            <FileIcon className="w-5 h-5 text-[#5865F2]" />
          </div>
          <div>
            <p className="text-sm text-[#00a8fc] hover:underline cursor-pointer font-medium">{component.file?.url?.replace("attachment://", "") || "arquivo"}</p>
            <p className="text-[11px] text-[#949ba4]">Arquivo</p>
          </div>
        </div>
      )
    default:
      return <div className="text-xs text-[#949ba4] py-1">{`[Componente tipo ${component.type}]`}</div>
  }
}

function MarkdownText({ text, availableEmojis = [] }: { text: string; availableEmojis?: any[] }) {
  const lines = text.split("\n")

  const emojiMap = useMemo(() => {
    const map = new Map<string, { url: string; animated: boolean }>()
    for (const e of availableEmojis) {
      if (e.nome && (e.url || e.id)) {
        map.set(e.nome, {
          url: e.url || `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "webp"}?size=48`,
          animated: !!e.animated,
        })
      }
    }
    return map
  }, [availableEmojis])

  return (
    <>
      {lines.map((line: string, i: number) => {
        let content = line
        let className = ""

        if (content.startsWith("### ")) {
          content = content.slice(4)
          className = "text-base font-bold text-white"
        } else if (content.startsWith("## ")) {
          content = content.slice(3)
          className = "text-lg font-bold text-white"
        } else if (content.startsWith("# ")) {
          content = content.slice(2)
          className = "text-xl font-bold text-white"
        } else if (content.startsWith("-# ")) {
          content = content.slice(3)
          className = "text-xs text-[#949ba4]"
        }

        const formatted = content
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\*\*\*(.+?)\*\*\*/g, '<strong class="text-white font-semibold"><em>$1</em></strong>')
          .replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>')
          .replace(/~~(.+?)~~/g, '<del>$1</del>')
          .replace(/`(.+?)`/g, '<code class="bg-[#2b2d31] px-1 rounded text-xs text-[#e8a2a2]">$1</code>')
          .replace(/\{emoji:([a-zA-Z0-9_]+)\}/g, (_match: string, nome: string) => {
            const emoji = emojiMap.get(nome)
            if (emoji) return `<img src="${emoji.url}" alt=":${nome}:" title=":${nome}:" class="inline-block align-middle" style="width:1.2em;height:1.2em;margin:0 1px;vertical-align:-0.2em;" />`
            const uni = availableEmojis.find((e: any) => e.nome === nome && !e.url && !e.id)?.formato
            return uni ?? `{emoji:${nome}}`
          })
          .replace(/\$\{emoji\(['"]([^'"]+)['"]\)\}/g, (_match: string, nome: string) => {
            const emoji = emojiMap.get(nome)
            if (emoji) {
              return `<img src="${emoji.url}" alt=":${nome}:" title=":${nome}:" class="inline-block align-middle" style="width:1.2em;height:1.2em;margin:0 1px;vertical-align:-0.2em;" />`
            }
            return `<span class="inline-flex items-center justify-center bg-red-500/20 border border-red-500/40 rounded text-red-400 align-middle" style="width:1.2em;height:1.2em;font-size:0.55em;vertical-align:-0.2em;" title="Emoji '${nome}' n\u00e3o encontrado">✖</span>`
          })

        return (
          <div key={i} className={`${className} leading-[1.4]`}>
            {line === "" ? (
              <br />
            ) : (
              // biome-ignore lint/security/noDangerouslySetInnerHtml: texto já escapado acima; só as tags do markdown/emoji são geradas aqui
              <span className="inline items-baseline" dangerouslySetInnerHTML={{ __html: formatted }} />
            )}
          </div>
        )
      })}
    </>
  )
}
