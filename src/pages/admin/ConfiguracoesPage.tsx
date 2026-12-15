import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getSupabaseClient } from '../../lib/supabase'
import {
  montarLinkWhatsApp,
  normalizarTelefoneBR,
  type TelefoneNormalizado,
} from '../../lib/whatsapp'

type Props = {
  padariaId: string
  ownerId: string
  nomeInicial: string
  whatsappInicial: string | null
  slug: string
  onPadariaAtualizada: (nome: string, whatsapp: string | null) => void
}

function mascararWhatsApp(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 13)
  if (digitos.length <= 2) return digitos
  if (digitos.startsWith('55')) {
    if (digitos.length <= 4) return `+55 (${digitos.slice(2)}`
    const ddd = digitos.slice(2, 4)
    const numero = digitos.slice(4)
    if (numero.length <= 4) return `+55 (${ddd}) ${numero}`
    if (numero.length <= 9) {
      return `+55 (${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`
    }
  }
  const semPais = digitos.startsWith('55') ? digitos.slice(2) : digitos
  if (semPais.length <= 2) return `(${semPais}`
  const ddd = semPais.slice(0, 2)
  const numero = semPais.slice(2)
  if (numero.length <= 4) return `(${ddd}) ${numero}`
  return `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5, 9)}`
}

export function ConfiguracoesPage({
  padariaId,
  ownerId,
  nomeInicial,
  whatsappInicial,
  slug,
  onPadariaAtualizada,
}: Props) {
  const [nome, setNome] = useState(nomeInicial)
  const [whatsapp, setWhatsapp] = useState(
    whatsappInicial ? mascararWhatsApp(whatsappInicial) : '',
  )
  const [telefone, setTelefone] = useState<TelefoneNormalizado | null>(
    normalizarTelefoneBR(whatsappInicial),
  )
  const [erros, setErros] = useState<{ nome?: string; whatsapp?: string }>({})
  const [salvando, setSalvando] = useState(false)
  const [status, setStatus] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const publicUrl =
    typeof window === 'undefined' ? '' : `${window.location.origin}/${slug}`

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  function validar(): { nome?: string; whatsapp?: string } {
    const novosErros: { nome?: string; whatsapp?: string } = {}
    if (nome.trim().length < 2 || nome.trim().length > 80) {
      novosErros.nome = 'Informe um nome entre 2 e 80 caracteres.'
    }

    if (whatsapp.trim()) {
      const normalizado = normalizarTelefoneBR(whatsapp)
      setTelefone(normalizado)
      if (!normalizado) {
        novosErros.whatsapp = 'Informe um número válido com DDD.'
      } else if (normalizado.tipo === 'fixo') {
        novosErros.whatsapp = 'Este número é fixo. Cadastre um celular com WhatsApp.'
        setTelefone(null)
      }
    } else {
      setTelefone(null)
    }
    return novosErros
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (salvando) return

    const novosErros = validar()
    setErros(novosErros)
    if (Object.keys(novosErros).length > 0) {
      setStatus('')
      return
    }

    const normalizado = whatsapp.trim()
      ? normalizarTelefoneBR(whatsapp)
      : null
    setSalvando(true)
    setStatus('')
    try {
      const { error } = await getSupabaseClient()
        .from('padarias')
        .update({
          nome: nome.trim(),
          whatsapp: normalizado?.tipo === 'celular' ? normalizado.numero : null,
        })
        .eq('id', padariaId)
        .eq('owner_id', ownerId)

      if (error) throw error
      onPadariaAtualizada(
        nome.trim(),
        normalizado?.tipo === 'celular' ? normalizado.numero : null,
      )
      setStatus('Configurações salvas.')
    } catch {
      setStatus('Não foi possível salvar as configurações. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setStatus('Link público copiado.')
    } catch {
      setStatus('Não foi possível copiar. Selecione o link manualmente.')
    }
  }

  const mensagemTeste = 'Olá! Estou testando o WhatsApp da minha padaria.'
  const linkTeste =
    telefone?.tipo === 'celular'
      ? montarLinkWhatsApp(telefone.numero, mensagemTeste)
      : null

  return (
    <section>
      <header className="mb-6">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-bold tracking-tight"
        >
          Configurações
        </h1>
        <p className="mt-2 text-slate-300">
          Configure os dados públicos da sua padaria.
        </p>
      </header>

      <form
        noValidate
        onSubmit={salvar}
        className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 sm:p-6"
      >
        <div>
          <label htmlFor="nome-padaria" className="block text-sm font-medium">
            Nome da padaria
          </label>
          <input
            id="nome-padaria"
            value={nome}
            minLength={2}
            maxLength={80}
            onChange={(evento) => setNome(evento.target.value)}
            aria-invalid={Boolean(erros.nome)}
            aria-describedby={erros.nome ? 'nome-padaria-erro' : undefined}
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4 py-3"
          />
          {erros.nome && (
            <p id="nome-padaria-erro" className="mt-2 text-sm text-red-300">
              {erros.nome}
            </p>
          )}
        </div>

        <div className="mt-5">
          <label htmlFor="whatsapp-padaria" className="block text-sm font-medium">
            WhatsApp para receber pedidos
          </label>
          <input
            id="whatsapp-padaria"
            type="tel"
            inputMode="tel"
            value={whatsapp}
            onChange={(evento) => {
              setWhatsapp(mascararWhatsApp(evento.target.value))
              setErros((atuais) => ({ ...atuais, whatsapp: undefined }))
            }}
            aria-invalid={Boolean(erros.whatsapp)}
            aria-describedby="ajuda-whatsapp-padaria"
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4 py-3"
          />
          <p id="ajuda-whatsapp-padaria" className="mt-2 text-sm text-slate-300">
            Use o número com DDD que tem WhatsApp
          </p>
          {erros.whatsapp && (
            <p className="mt-2 text-sm text-red-300">{erros.whatsapp}</p>
          )}
        </div>

        {linkTeste && (
          <a
            href={linkTeste}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Testar meu WhatsApp, abre em uma nova aba"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-[#38BDF8] px-5 font-semibold text-[#38BDF8]"
          >
            Testar meu WhatsApp
          </a>
        )}

        <button
          type="submit"
          disabled={salvando}
          className="mt-5 min-h-12 w-full rounded-xl bg-[#38BDF8] px-5 font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
      </form>

      <div className="mt-5 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 sm:p-6">
        <h2 className="text-lg font-bold">Link público da padaria</h2>
        <label htmlFor="link-publico" className="sr-only">
          Link público da padaria
        </label>
        <input
          id="link-publico"
          readOnly
          value={publicUrl}
          className="mt-3 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4"
        />
        <button
          type="button"
          onClick={() => void copiarLink()}
          className="mt-4 min-h-12 rounded-xl border border-[#38BDF8] px-5 font-semibold text-[#38BDF8]"
        >
          Copiar link
        </button>
      </div>

      <p role="status" aria-live="polite" className="mt-4 min-h-6 text-sm text-slate-300">
        {status}
      </p>
    </section>
  )
}
